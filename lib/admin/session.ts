/**
 * Signed admin session cookie. Deliberately independent of Supabase Auth —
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

/** The payload, if the signature is ours and it hasn't expired. */
async function verify(token: string): Promise<Record<string, unknown> | null> {
  const [payloadB64, signatureB64] = token.split('.');
  if (!payloadB64 || !signatureB64) return null;

  const key = await getSigningKey();
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    fromBase64Url(signatureB64),
    new TextEncoder().encode(payloadB64)
  );
  if (!valid) return null;

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64)));
  } catch {
    return null;
  }

  if (typeof payload.email !== 'string' || typeof payload.exp !== 'number') return null;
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
  if (!payload || payload.purpose !== undefined) return null;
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
  if (!payload || payload.purpose !== 'staff_invite' || typeof payload.v !== 'string') return null;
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
  if (!payload || payload.purpose !== 'login_code' || typeof payload.id !== 'string' || typeof payload.h !== 'string') return null;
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
