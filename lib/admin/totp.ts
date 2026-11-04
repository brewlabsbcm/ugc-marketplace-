import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Time-based one-time codes (RFC 6238, the 6-digit codes Google
 * Authenticator, 1Password and Authy show), so an admin login needs the
 * phone as well as the password (security audit H-3).
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;

export function base32Decode(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/[\s=-]/g, '');
  let bits = '';
  for (const char of clean) {
    const value = ALPHABET.indexOf(char);
    if (value === -1) throw new Error('Not a base32 secret.');
    bits += value.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function base32Encode(bytes: Buffer): string {
  let bits = '';
  for (const byte of bytes) bits += byte.toString(2).padStart(8, '0');
  let out = '';
  for (let i = 0; i < bits.length; i += 5) out += ALPHABET[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
  return out;
}

/** The code for one 30-second step. */
export function totpCode(secret: Buffer, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac('sha1', secret).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const value = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return value.toString().padStart(6, '0');
}

/** Whether `code` is right for now, allowing one step either side for a
 *  phone clock that's a little off. */
export function verifyTotp(base32Secret: string, code: string, now: number = Date.now()): boolean {
  const entered = code.replace(/\s/g, '');
  if (!/^[0-9]{6}$/.test(entered)) return false;
  let secret: Buffer;
  try {
    secret = base32Decode(base32Secret);
  } catch {
    return false;
  }
  const step = Math.floor(now / 1000 / STEP_SECONDS);
  let match = false;
  for (const drift of [-1, 0, 1]) {
    const expected = Buffer.from(totpCode(secret, step + drift));
    if (timingSafeEqual(expected, Buffer.from(entered))) match = true;
  }
  return match;
}
