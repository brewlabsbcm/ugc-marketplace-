import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { PayoutDetails } from '@/lib/types';

/**
 * Bank account and PAN numbers are encrypted before they're saved (audit
 * L-5), so they don't sit readable in the database, its backups or the
 * Supabase dashboard. AES-256-GCM with `PAYOUT_ENCRYPTION_KEY` (32 random
 * bytes, base64: `openssl rand -base64 32`), which lives only in Vercel.
 *
 * Without the key, values are saved as before, and rows saved before the
 * key was set are read as they are: nothing breaks while it's being set
 * up. Keep the key safe: if it's lost, creators have to enter their bank
 * details again.
 */
const PREFIX = 'enc:v1:';

function key(): Buffer | null {
  const raw = process.env.PAYOUT_ENCRYPTION_KEY?.trim();
  if (!raw) return null;
  const k = Buffer.from(raw, 'base64');
  if (k.length !== 32) {
    console.error('[payout] PAYOUT_ENCRYPTION_KEY must be 32 bytes, base64. Saving unencrypted.');
    return null;
  }
  return k;
}

export function encryptPayoutValue(value: string): string {
  const k = key();
  if (!k) return value;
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
