import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

describe('payout encryption', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('round-trips and hides the number when a key is set', async () => {
    vi.stubEnv('PAYOUT_ENCRYPTION_KEY', Buffer.alloc(32, 7).toString('base64'));
    const { encryptPayoutValue, decryptPayoutValue } = await import('./payoutCrypto');
    const saved = encryptPayoutValue('123456789012');
    expect(saved).not.toContain('123456789012');
    expect(saved.startsWith('enc:v1:')).toBe(true);
    expect(decryptPayoutValue(saved)).toBe('123456789012');
  });

  it('refuses to save without a key instead of storing plain text, and still reads older plain rows', async () => {
    vi.stubEnv('PAYOUT_ENCRYPTION_KEY', '');
    const { encryptPayoutValue, decryptPayoutValue, payoutEncryptionReady, PayoutKeyError } = await import('./payoutCrypto');
    expect(() => encryptPayoutValue('ABCDE1234F')).toThrow(PayoutKeyError);
    expect(payoutEncryptionReady()).toBe(false);
    expect(decryptPayoutValue('ABCDE1234F')).toBe('ABCDE1234F');
  });

  it('refuses a key of the wrong length', async () => {
    vi.stubEnv('PAYOUT_ENCRYPTION_KEY', Buffer.alloc(16, 1).toString('base64'));
    const { encryptPayoutValue, PayoutKeyError } = await import('./payoutCrypto');
    expect(() => encryptPayoutValue('123456789012')).toThrow(PayoutKeyError);
  });

  it('returns nothing rather than garbage with the wrong key', async () => {
    vi.stubEnv('PAYOUT_ENCRYPTION_KEY', Buffer.alloc(32, 1).toString('base64'));
    const { encryptPayoutValue } = await import('./payoutCrypto');
    const saved = encryptPayoutValue('123456789012');
    vi.stubEnv('PAYOUT_ENCRYPTION_KEY', Buffer.alloc(32, 2).toString('base64'));
    const { decryptPayoutValue } = await import('./payoutCrypto');
    expect(decryptPayoutValue(saved)).toBe('');
  });
});
