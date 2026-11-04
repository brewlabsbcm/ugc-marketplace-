import 'server-only';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * The two people allowed through the admin login. The addresses aren't
 * secret; the passwords are — those live only as scrypt hashes in env vars,
 * generated with `npm run admin:hash-password`. Nothing here ever holds a
 * plaintext password.
 *
 * Each admin also has an authenticator-app secret (`npm run admin:totp`),
 * also in an env var. Once it's set, signing in needs the 6-digit code too.
 */
const ADMIN_ACCOUNTS = [
  {
    email: 'dhruv@blackcoffee.media',
    passwordHashEnvVar: 'ADMIN_DHRUV_PASSWORD_HASH',
    totpSecretEnvVar: 'ADMIN_DHRUV_TOTP_SECRET',
  },
  {
    email: 'nupur@blackcoffee.media',
    passwordHashEnvVar: 'ADMIN_NUPUR_PASSWORD_HASH',
    totpSecretEnvVar: 'ADMIN_NUPUR_TOTP_SECRET',
  },
] as const;

/** For notifying admin by email (e.g. a new brand inquiry) — reuses the
 *  same two real addresses rather than a separately-configured list. */
export const ADMIN_EMAILS: readonly string[] = ADMIN_ACCOUNTS.map((a) => a.email);

export function isAllowedAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return ADMIN_ACCOUNTS.some((account) => account.email === normalized);
}

export function verifyAdminPassword(email: string, password: string): boolean {
  const normalized = email.trim().toLowerCase();
  const account = ADMIN_ACCOUNTS.find((a) => a.email === normalized);
  if (!account) return false;

  const stored = process.env[account.passwordHashEnvVar];
  if (!stored) return false;
  return verifyPasswordHash(stored, password);
}

/** A `salt:hash` scrypt pair, the same format `npm run admin:hash-password` prints. */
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

/** The admin's authenticator secret (base32), or null if not set up yet. */
export function adminTotpSecret(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  const account = ADMIN_ACCOUNTS.find((a) => a.email === normalized);
  return (account && process.env[account.totpSecretEnvVar]?.trim()) || null;
}
