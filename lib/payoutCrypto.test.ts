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

  it('keeps working without a key, and reads older plain rows', async () => {
    vi.stubEnv('PAYOUT_ENCRYPTION_KEY', '');
    const { encryptPayoutValue, decryptPayoutValue } = await import('./payoutCrypto');
    expect(encryptPayoutValue('ABCDE1234F')).toBe('ABCDE1234F');
    expect(decryptPayoutValue('ABCDE1234F')).toBe('ABCDE1234F');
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
