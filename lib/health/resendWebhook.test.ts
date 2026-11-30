import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { problemFrom, verifyResendSignature } from './resendWebhook';

const secret = `whsec_${Buffer.from('a-test-signing-secret').toString('base64')}`;
const sign = (id: string, ts: string, body: string) => `v1,${createHmac('sha256', Buffer.from(secret.slice(6), 'base64')).update(`${id}.${ts}.${body}`).digest('base64')}`;
const now = 1_800_000_000;

describe('Resend webhook signature', () => {
  const body = '{"type":"email.bounced"}';
  it('accepts a correctly signed call', () => {
    expect(verifyResendSignature(secret, { id: 'm1', timestamp: String(now), signature: sign('m1', String(now), body) }, body, now)).toBe(true);
  });
  it('accepts when several signatures are listed and one matches', () => {
    expect(verifyResendSignature(secret, { id: 'm1', timestamp: String(now), signature: `v1,AAAA ${sign('m1', String(now), body)}` }, body, now)).toBe(true);
  });
  it('refuses a changed body, a wrong secret, a missing header and an old call', () => {
    const good = sign('m1', String(now), body);
    expect(verifyResendSignature(secret, { id: 'm1', timestamp: String(now), signature: good }, `${body} `, now)).toBe(false);
    expect(verifyResendSignature('whsec_b3RoZXI=', { id: 'm1', timestamp: String(now), signature: good }, body, now)).toBe(false);
    expect(verifyResendSignature(secret, { id: null, timestamp: String(now), signature: good }, body, now)).toBe(false);
    expect(verifyResendSignature(secret, { id: 'm1', timestamp: String(now - 3600), signature: sign('m1', String(now - 3600), body) }, body, now)).toBe(false);
  });
});

describe('what counts as an email problem', () => {
  it('a bounce is an error, with only the recipient domain kept', () => {
    const p = problemFrom({ type: 'email.bounced', data: { subject: 'An offer from ARKs: ₹10,000', to: ['someone@gmail.com'], bounce: { type: 'Permanent', message: 'mailbox does not exist' } } });
    expect(p?.level).toBe('error');
    expect(p?.details).toEqual({ subject: 'An offer from ARKs: ₹10,000', toDomain: 'gmail.com', reason: 'mailbox does not exist' });
    expect(JSON.stringify(p)).not.toContain('someone@');
  });
  it('a delay is a warning; delivered and opened are not problems', () => {
    expect(problemFrom({ type: 'email.delivery_delayed', data: {} })?.level).toBe('warning');
    expect(problemFrom({ type: 'email.delivered', data: {} })).toBeNull();
    expect(problemFrom({ type: 'email.opened', data: {} })).toBeNull();
  });
});
