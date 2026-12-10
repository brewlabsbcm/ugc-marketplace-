import 'server-only';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { createSignedValue, readSignedValue, shortCookieOptions } from '@/lib/admin/session';
import { checkRateLimit } from '@/lib/rate-limit';

/**
 * A 6-digit code emailed to someone to prove they own the address, used
 * before a creator account exists (docs/BCN_PROTOTYPE_PROMPT.md, Accounts).
 * Nothing is stored in the database: the code's HMAC rides in a signed,
 * httpOnly cookie for 10 minutes, so the cookie alone cannot be used to
 * work the code out. Five tries per code, then a new one is needed.
 * The code is never put in an email subject or a log.
 */

const CODE_TTL_SECONDS = 600;
const MAX_TRIES = 5;

export function newEmailCode(): { code: string; id: string } {
  return { code: randomInt(0, 1_000_000).toString().padStart(6, '0'), id: randomBytes(12).toString('hex') };
}

function secret(): string {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('ADMIN_SESSION_SECRET is missing or shorter than 32 characters.');
  return s;
}

export function hashEmailCode(purpose: string, email: string, id: string, code: string): string {
  return createHmac('sha256', secret()).update(`${purpose}:${email}:${id}:${code}`).digest('hex');
}

export function emailCodeMatches(purpose: string, email: string, id: string, entered: string, hash: string): boolean {
  const clean = entered.replace(/\s/g, '');
  if (!/^[0-9]{6}$/.test(clean)) return false;
  const a = Buffer.from(hashEmailCode(purpose, email, id, clean), 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Makes a code for this address and remembers its hash in a cookie. Returns the code to email. */
export async function issueEmailCode(purpose: string, email: string): Promise<string> {
  const { code, id } = newEmailCode();
  const value = JSON.stringify({ email, id, hash: hashEmailCode(purpose, email, id, code) });
  const token = await createSignedValue(`code:${purpose}`, value, CODE_TTL_SECONDS);
  (await cookies()).set(`bcn_code_${purpose}`, token, shortCookieOptions(CODE_TTL_SECONDS));
  return code;
}

export type CodeCheck = 'ok' | 'expired' | 'wrong' | 'locked';

/** Checks what was typed against the cookie. A right code is used up. */
export async function checkEmailCode(purpose: string, email: string, entered: string): Promise<CodeCheck> {
  const jar = await cookies();
  const name = `bcn_code_${purpose}`;
  const raw = await readSignedValue(jar.get(name)?.value, `code:${purpose}`);
  if (!raw) return 'expired';
  let parsed: { email: string; id: string; hash: string };
  try {
    parsed = JSON.parse(raw);
  } catch {
    return 'expired';
  }
  if (parsed.email !== email) return 'expired';
  const tries = await checkRateLimit(`code-try:${purpose}:${parsed.id}`, MAX_TRIES, CODE_TTL_SECONDS);
  if (!tries.allowed) {
    jar.delete(name);
    return 'locked';
  }
  if (!emailCodeMatches(purpose, email, parsed.id, entered, parsed.hash)) return 'wrong';
  jar.delete(name);
  return 'ok';
}
