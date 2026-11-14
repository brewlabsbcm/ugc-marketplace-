import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const { readSignedRequest } = await import('./instagram');

const SECRET = 'test-app-secret'; // secret-scan:allow (a made-up value for the test)
const sign = (payload: object, secret = SECRET) => {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', secret).update(body).digest('base64url');
  return `${sig}.${body}`;
};

describe('readSignedRequest (Meta disconnect and deletion requests)', () => {
  beforeEach(() => vi.stubEnv('INSTAGRAM_APP_SECRET', SECRET));
  afterEach(() => vi.unstubAllEnvs());

  it('reads the account ID from a genuine request', () => {
    expect(readSignedRequest(sign({ algorithm: 'HMAC-SHA256', issued_at: 1, user_id: '17841400000000000' }))).toBe('17841400000000000');
  });

  it('accepts a numeric user_id', () => {
    expect(readSignedRequest(sign({ algorithm: 'HMAC-SHA256', user_id: 1234 }))).toBe('1234');
  });

  it('rejects a request signed with another secret', () => {
    expect(readSignedRequest(sign({ algorithm: 'HMAC-SHA256', user_id: '1' }, 'someone-else'))).toBeNull();
  });

  it('rejects a payload changed after signing', () => {
    const [sig] = sign({ algorithm: 'HMAC-SHA256', user_id: '1' }).split('.');
    const forged = Buffer.from(JSON.stringify({ algorithm: 'HMAC-SHA256', user_id: '2' })).toString('base64url');
    expect(readSignedRequest(`${sig}.${forged}`)).toBeNull();
  });

  it('rejects junk, an empty value and a missing secret', () => {
    expect(readSignedRequest('not-a-signed-request')).toBeNull();
    expect(readSignedRequest('')).toBeNull();
    expect(readSignedRequest(null)).toBeNull();
    vi.stubEnv('INSTAGRAM_APP_SECRET', '');
    expect(readSignedRequest(sign({ algorithm: 'HMAC-SHA256', user_id: '1' }))).toBeNull();
  });
});
