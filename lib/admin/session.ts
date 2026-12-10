/**
 * Signed admin session cookie. Deliberately independent of Supabase Auth:
 * admins never get an `auth.users` row, so this can't piggyback on
 * `supabase.auth.getUser()`. Verification is pure signature + expiry, no
 * network call, so the same code runs in edge middleware and in Node.
 */

export const ADMIN_SESSION_COOKIE = 'bcm_admin_session';
const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12h

interface AdminSessionPayload {
  email: string;
  /** When it was issued: signing out ends every session issued before. */
  iat: number;
  exp: number;
}

function getSigningKey(): Promise<CryptoKey> {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error('ADMIN_SESSION_SECRET is not set.');
  if (secret.length < 32) throw new Error('ADMIN_SESSION_SECRET must be at least 32 characters.');

  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ]);
}

function toBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (const byte of arr) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): ArrayBuffer {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function sign(payload: object): Promise<string> {
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await getSigningKey();
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64));
  return `${payloadB64}.${toBase64Url(signature)}`;
}

/** Compares two signatures without stopping at the first difference, so
 *  the time taken says nothing about how much of a guess was right. */
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** The payload, if the signature is ours and it hasn't expired. */
async function verify(token: string): Promise<Record<string, unknown> | null> {
  const [payloadB64, signatureB64] = token.split('.');
  if (!payloadB64 || !signatureB64) return null;

  // Re-sign and compare, rather than crypto.subtle.verify(): verify needs
  // the signature as bytes, and in the edge sandbox (middleware in local
  // dev) bytes built here come from another realm and are rejected
  // outright, which made every admin page a 500 locally.
  const key = await getSigningKey();
  const expected = toBase64Url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadB64)));
  if (!constantTimeEqual(expected, signatureB64)) return null;

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64)));
  } catch {
    return null;
  }

  if (typeof payload.exp !== 'number') return null;
  if (payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

export async function createAdminSessionToken(email: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = { email, iat: now, exp: now + ADMIN_SESSION_MAX_AGE_SECONDS };
  return sign(payload);
}

/** Signature and expiry only (this also runs in edge middleware). Whether
 *  the person still has access, and with which role, is checked in Node by
 *  getAdminSession (lib/admin/guard.ts). */
export async function verifyAdminSessionToken(token: string): Promise<{ email: string; issuedAt: number } | null> {
  const payload = await verify(token);
  // An invite link is signed with the same key; it must never work as a session.
  if (!payload || payload.purpose !== undefined || typeof payload.email !== 'string') return null;
  // Sessions from before issue times were added count as issued at 0.
  return { email: payload.email as string, issuedAt: typeof payload.iat === 'number' ? payload.iat : 0 };
}

const STAFF_INVITE_MAX_AGE_SECONDS = 60 * 60 * 72; // 3 days

/** The link an owner emails to a new team member to set their password.
 *  `version` is the account's password_set_at (or 'new'), so the link stops
 *  working once a password has been set with it. */
export async function createStaffInviteToken(email: string, version: string): Promise<string> {
  return sign({ purpose: 'staff_invite', email, v: version, exp: Math.floor(Date.now() / 1000) + STAFF_INVITE_MAX_AGE_SECONDS });
}

export async function verifyStaffInviteToken(token: string): Promise<{ email: string; version: string } | null> {
  const payload = await verify(token);
  if (!payload || payload.purpose !== 'staff_invite' || typeof payload.email !== 'string' || typeof payload.v !== 'string') return null;
  return { email: payload.email as string, version: payload.v };
}

export function adminSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  };
}

const LOGIN_CODE_MAX_AGE_SECONDS = 60 * 10; // 10 min

/** The emailed sign-in code's cookie (lib/admin/loginCode.ts): which
 *  account it's for, a one-off id, and an HMAC of the code, never the code
 *  itself. Signed with the same key, so it can't be made up or edited. */
export const ADMIN_CODE_COOKIE = 'bcm_admin_code';

export async function createLoginCodeToken(email: string, id: string, codeHash: string): Promise<string> {
  return sign({ purpose: 'login_code', email, id, h: codeHash, exp: Math.floor(Date.now() / 1000) + LOGIN_CODE_MAX_AGE_SECONDS });
}

export async function verifyLoginCodeToken(token: string): Promise<{ email: string; id: string; codeHash: string } | null> {
  const payload = await verify(token);
  if (
    !payload ||
    payload.purpose !== 'login_code' ||
    typeof payload.email !== 'string' ||
    typeof payload.id !== 'string' ||
    typeof payload.h !== 'string'
  ) {
    return null;
  }
  return { email: payload.email as string, id: payload.id, codeHash: payload.h };
}

export function loginCodeCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge: LOGIN_CODE_MAX_AGE_SECONDS,
  };
}

export type PortalRole = 'brand' | 'creator';

/** Which portal a Supabase login belongs to, cached in a signed cookie so
 *  middleware can send people to the right place without a database read
 *  on every request. It only decides redirects; RLS still decides what any
 *  page can read. Tied to the login's id, so another login on the same
 *  browser is looked up afresh. */
export const ROLE_HINT_COOKIE = 'bcn_role';
const ROLE_HINT_MAX_AGE_SECONDS = 60 * 60 * 12;

export async function createRoleHintToken(userId: string, role: PortalRole): Promise<string> {
  return sign({ purpose: 'role', uid: userId, role, exp: Math.floor(Date.now() / 1000) + ROLE_HINT_MAX_AGE_SECONDS });
}

export async function verifyRoleHintToken(token: string, userId: string): Promise<PortalRole | null> {
  const payload = await verify(token).catch(() => null);
  if (!payload || payload.purpose !== 'role' || payload.uid !== userId) return null;
  return payload.role === 'brand' || payload.role === 'creator' ? payload.role : null;
}

export function roleHintCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: ROLE_HINT_MAX_AGE_SECONDS,
  };
}

/**
 * A small signed value for a cookie (Instagram's sign-in state, an
 * application's connected-account claim). Same key and checks as the
 * session; `purpose` keeps one kind from being used as another.
 */
export async function createSignedValue(purpose: string, value: string, maxAgeSeconds: number): Promise<string> {
  return sign({ purpose, v: value, exp: Math.floor(Date.now() / 1000) + maxAgeSeconds });
}

export async function readSignedValue(token: string | undefined, purpose: string): Promise<string | null> {
  if (!token) return null;
  const payload = await verify(token).catch(() => null);
  if (!payload || payload.purpose !== purpose || typeof payload.v !== 'string') return null;
  return payload.v;
}

export function shortCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSeconds,
  };
}
