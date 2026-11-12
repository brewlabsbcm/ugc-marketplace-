import 'server-only';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

/**
 * The 6-digit code emailed at admin sign-in (security audit H-3), so
 * signing in needs the inbox as well as the password. Nothing is stored:
 * the code's HMAC rides in a signed, httpOnly cookie for 10 minutes
 * (lib/admin/session.ts), keyed with ADMIN_SESSION_SECRET so the cookie
 * alone can't be used to work the code out.
 */

export function newLoginCode(): { code: string; id: string } {
  return { code: randomInt(0, 1_000_000).toString().padStart(6, '0'), id: randomBytes(12).toString('hex') };
}

export function hashLoginCode(email: string, id: string, code: string): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) throw new Error('ADMIN_SESSION_SECRET is not set.');
  return createHmac('sha256', secret).update(`login_code:${email}:${id}:${code}`).digest('hex');
}

export function loginCodeMatches(email: string, id: string, entered: string, codeHash: string): boolean {
  const clean = entered.replace(/\s/g, '');
  if (!/^[0-9]{6}$/.test(clean)) return false;
  const a = Buffer.from(hashLoginCode(email, id, clean), 'hex');
  const b = Buffer.from(codeHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Codes are on unless ADMIN_EMAIL_CODES=off, the way back in if email
 *  ever stops working (then sign-in is password only; System health shows it). */
export function emailCodesEnabled(): boolean {
  return process.env.ADMIN_EMAIL_CODES?.trim().toLowerCase() !== 'off';
}
