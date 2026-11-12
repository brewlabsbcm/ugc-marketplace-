import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

beforeAll(() => {
  process.env.ADMIN_SESSION_SECRET = 'test-secret-test-secret-test-secret'; // secret-scan:allow (test value)
});

describe('emailed admin sign-in code', async () => {
  const { newLoginCode, hashLoginCode, loginCodeMatches, emailCodesEnabled } = await import('./loginCode');

  it('makes 6-digit codes', () => {
    for (let i = 0; i < 50; i++) expect(newLoginCode().code).toMatch(/^[0-9]{6}$/);
  });

  it('accepts the right code only, for the right account and id', () => {
    const { code, id } = newLoginCode();
    const h = hashLoginCode('a@x.com', id, code);
    expect(loginCodeMatches('a@x.com', id, code, h)).toBe(true);
    expect(loginCodeMatches('a@x.com', id, `${code.slice(0, 3)} ${code.slice(3)}`, h)).toBe(true);
    const wrong = code === '000000' ? '000001' : '000000';
    expect(loginCodeMatches('a@x.com', id, wrong, h)).toBe(false);
    expect(loginCodeMatches('b@x.com', id, code, h)).toBe(false);
    expect(loginCodeMatches('a@x.com', 'other', code, h)).toBe(false);
    expect(loginCodeMatches('a@x.com', id, '', h)).toBe(false);
    expect(loginCodeMatches('a@x.com', id, code, 'not-hex')).toBe(false);
  });

  it('is on unless switched off', () => {
    delete process.env.ADMIN_EMAIL_CODES;
    expect(emailCodesEnabled()).toBe(true);
    process.env.ADMIN_EMAIL_CODES = 'OFF';
    expect(emailCodesEnabled()).toBe(false);
    delete process.env.ADMIN_EMAIL_CODES;
  });
});
