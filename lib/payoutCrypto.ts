import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { PayoutDetails } from '@/lib/types';

/**
 * Bank account and PAN numbers are encrypted before they're saved (audit
 * L-5), so they don't sit readable in the database, its backups or the
 * Supabase dashboard. AES-256-GCM with `PAYOUT_ENCRYPTION_KEY` (32 random
 * bytes, base64: `openssl rand -base64 32`), which lives only in Vercel.
 *
 * The key is mandatory. Without a valid key, saving FAILS (it throws
 * PayoutKeyError) instead of storing the number in plain text (audit H1).
 * Rows saved in plain text before are still read as they are. Keep the key
 * safe: if it's lost, creators have to enter their bank details again.
 */
export class PayoutKeyError extends Error {
  constructor() {
    super('PAYOUT_ENCRYPTION_KEY is missing or is not 32 bytes of base64, so bank details cannot be saved.');
    this.name = 'PayoutKeyError';
  }
}

/** Shown to a person when saving fails because the key is not set up. */
export const PAYOUT_NOT_READY_MESSAGE = 'Bank details cannot be saved right now. BCN has been told. Please try again later.';

const PREFIX = 'enc:v1:';

function key(): Buffer | null {
  const raw = process.env.PAYOUT_ENCRYPTION_KEY?.trim();
  if (!raw) return null;
  const k = Buffer.from(raw, 'base64');
  if (k.length !== 32) {
    console.error('[payout] PAYOUT_ENCRYPTION_KEY must be 32 bytes, base64.');
    return null;
  }
  return k;
}

/** Whether saving bank details can work. For System health. */
export function payoutEncryptionReady(): boolean {
  return key() !== null;
}

export function encryptPayoutValue(value: string): string {
  const k = key();
  if (!k) throw new PayoutKeyError();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', k, iv);
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}

/** The plain value, or '' if it can't be read (wrong or missing key). */
export function decryptPayoutValue<T extends string | null>(value: T): T | string {
  if (!value || !value.startsWith(PREFIX)) return value;
  const k = key();
  if (!k) return '';
  try {
    const raw = Buffer.from(value.slice(PREFIX.length), 'base64');
    const decipher = createDecipheriv('aes-256-gcm', k, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    console.error('[payout] could not decrypt a saved value (was the key changed?)');
    return '';
  }
}

export function readablePayout<T extends PayoutDetails | null>(row: T): T {
  if (!row) return row;
  return { ...row, account_number: decryptPayoutValue(row.account_number), pan_number: decryptPayoutValue(row.pan_number) };
}
