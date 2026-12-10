import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined, set: () => undefined, delete: () => undefined }) }));
vi.mock('@/lib/admin/session', () => ({ createSignedValue: async () => '', readSignedValue: async () => null, shortCookieOptions: () => ({}) }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }) }));

beforeAll(() => {
  process.env.ADMIN_SESSION_SECRET = 'x'.repeat(40);
});

describe('email codes', () => {
  it('makes six digits and a different id each time', async () => {
    const { newEmailCode } = await import('./emailCode');
    const a = newEmailCode();
    const b = newEmailCode();
    expect(a.code).toMatch(/^[0-9]{6}$/);
    expect(a.id).not.toBe(b.id);
  });

  it('accepts the right code (spaces allowed) and nothing else', async () => {
    const { hashEmailCode, emailCodeMatches } = await import('./emailCode');
    const hash = hashEmailCode('apply', 'a@b.co', 'id1', '123456');
    expect(emailCodeMatches('apply', 'a@b.co', 'id1', '123 456', hash)).toBe(true);
    expect(emailCodeMatches('apply', 'a@b.co', 'id1', '123457', hash)).toBe(false);
    expect(emailCodeMatches('apply', 'other@b.co', 'id1', '123456', hash)).toBe(false);
    expect(emailCodeMatches('reset', 'a@b.co', 'id1', '123456', hash)).toBe(false);
    expect(emailCodeMatches('apply', 'a@b.co', 'id1', 'abcdef', hash)).toBe(false);
  });

  it('refuses to work without a long secret', async () => {
    const { hashEmailCode } = await import('./emailCode');
    process.env.ADMIN_SESSION_SECRET = 'short';
    expect(() => hashEmailCode('apply', 'a@b.co', 'id', '123456')).toThrow();
    process.env.ADMIN_SESSION_SECRET = 'x'.repeat(40);
  });
});
