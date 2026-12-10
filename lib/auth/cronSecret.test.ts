import { afterEach, describe, expect, it } from 'vitest';
import { isCronRequest } from './cronSecret';

const req = (auth?: string) => new Request('https://x.test/api/cron/offers', { headers: auth ? { authorization: auth } : {} });

describe('cron secret', () => {
  const before = process.env.CRON_SECRET;
  afterEach(() => {
    if (before === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = before;
  });

  it('refuses everything when no secret is set', () => {
    delete process.env.CRON_SECRET;
    expect(isCronRequest(req('Bearer '))).toBe(false);
    expect(isCronRequest(req())).toBe(false);
  });
  it('accepts the right secret and nothing else', () => {
    process.env.CRON_SECRET = 'a-long-secret-value'; // secret-scan:allow (test value)
    expect(isCronRequest(req('Bearer a-long-secret-value'))).toBe(true);
    expect(isCronRequest(req('Bearer a-long-secret-valuf'))).toBe(false);
    expect(isCronRequest(req('Bearer short'))).toBe(false);
    expect(isCronRequest(req())).toBe(false);
  });
});
