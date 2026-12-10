import { beforeAll, describe, expect, it } from 'vitest';
import {
  createAdminSessionToken,
  createStaffInviteToken,
  verifyAdminSessionToken,
  verifyStaffInviteToken,
} from './session';

beforeAll(() => {
  process.env.ADMIN_SESSION_SECRET = 'test-secret-for-vitest-only-0123456789'; // secret-scan:allow (test value)
});

describe('admin tokens', () => {
  it('a session token works as a session', async () => {
    const token = await createAdminSessionToken('owner@blackcoffee.media');
    const session = await verifyAdminSessionToken(token);
    expect(session?.email).toBe('owner@blackcoffee.media');
    // Carries when it was issued, so signing out can end it (audit L-2).
    expect(Math.abs((session?.issuedAt ?? 0) - Date.now() / 1000)).toBeLessThan(5);
  });

  it('an invite link never works as a session, and a session never works as an invite', async () => {
    const invite = await createStaffInviteToken('team@blackcoffee.media', 'new');
    expect(await verifyAdminSessionToken(invite)).toBeNull();
    expect(await verifyStaffInviteToken(invite)).toEqual({ email: 'team@blackcoffee.media', version: 'new' });
    const session = await createAdminSessionToken('team@blackcoffee.media');
    expect(await verifyStaffInviteToken(session)).toBeNull();
  });

  it('rejects a tampered token', async () => {
    const token = await createAdminSessionToken('owner@blackcoffee.media');
    const [payload, sig] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ email: 'attacker@x.com', exp: 9999999999 })).toString('base64url');
    expect(await verifyAdminSessionToken(`${forged}.${sig}`)).toBeNull();
    expect(await verifyAdminSessionToken(`${payload}.${sig}x`)).toBeNull();
  });
});
