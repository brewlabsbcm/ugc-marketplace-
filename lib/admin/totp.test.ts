import { describe, expect, it } from 'vitest';
import { base32Decode, base32Encode, totpCode, verifyTotp } from './totp';

// RFC 6238 appendix B: SHA-1 secret "12345678901234567890", 8-digit codes;
// the 6-digit code is the last six digits.
const RFC_SECRET = Buffer.from('12345678901234567890');
const RFC_BASE32 = base32Encode(RFC_SECRET);

describe('totp', () => {
  it('matches the RFC 6238 test vectors', () => {
    expect(totpCode(RFC_SECRET, Math.floor(59 / 30))).toBe('287082');
    expect(totpCode(RFC_SECRET, Math.floor(1111111109 / 30))).toBe('081804');
    expect(totpCode(RFC_SECRET, Math.floor(1234567890 / 30))).toBe('005924');
    expect(totpCode(RFC_SECRET, Math.floor(2000000000 / 30))).toBe('279037');
  });

  it('round-trips base32', () => {
    expect(base32Decode(RFC_BASE32).equals(RFC_SECRET)).toBe(true);
  });

  it('accepts the current code and one step of clock drift, nothing else', () => {
    const now = 1111111109 * 1000;
    expect(verifyTotp(RFC_BASE32, '081804', now)).toBe(true);
    expect(verifyTotp(RFC_BASE32, '081 804', now)).toBe(true);
    expect(verifyTotp(RFC_BASE32, '081804', now + 30_000)).toBe(true);
    expect(verifyTotp(RFC_BASE32, '081804', now + 90_000)).toBe(false);
    expect(verifyTotp(RFC_BASE32, '000000', now)).toBe(false);
    expect(verifyTotp(RFC_BASE32, '', now)).toBe(false);
    expect(verifyTotp('not base32!', '081804', now)).toBe(false);
  });
});
