import 'server-only';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * Password hashing for staff. Every staff password is stored only as a
 * scrypt hash in the database (staff_accounts.password_hash). There are no
 * passwords or hashes in environment variables, and no built-in accounts:
 * the people allowed in are the rows of staff_accounts (migration 0064).
 * Signing in also needs a 6-digit emailed code (lib/admin/loginCode.ts).
 */

/** A `salt:hash` scrypt pair. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPasswordHash(stored: string, password: string): boolean {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;

  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  const derived = scryptSync(password, salt, expected.length);

  return derived.length === expected.length && timingSafeEqual(derived, expected);
}
