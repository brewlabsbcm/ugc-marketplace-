import 'server-only';
import { cookies, headers } from 'next/headers';
import { adminTotpSecret } from '@/lib/admin/credentials';
import { recordStaffSignIn, verifyStaffPassword } from '@/lib/admin/staff';
import { ADMIN_SESSION_COOKIE, adminSessionCookieOptions, createAdminSessionToken } from '@/lib/admin/session';
import { verifyTotp } from '@/lib/admin/totp';
import { adminSignInAlertEmail } from '@/lib/emails/admin';
import { sendEmail } from '@/lib/email';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export type AdminSignInResult =
  | { ok: true }
  | { ok: false; message: string; needsCode?: boolean };

function tooMany(retryAfterSeconds: number): AdminSignInResult {
  const minutes = Math.ceil(retryAfterSeconds / 60);
  return { ok: false, message: `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.` };
}

/**
 * The one admin sign-in check, for /admin/login and the shared /login
 * (security audit H-3). Limits attempts per IP and per admin account, in
 * the shared counter (lib/rate-limit.ts), so spreading guesses across IPs
 * or Vercel instances doesn't get around them. Asks for the authenticator
 * code once the password is right, when that admin has one set up. Emails
 * the admin on every successful sign-in. Sets the session cookie; the
 * caller redirects.
 */
export async function signInAdmin(email: string, password: string, code: string): Promise<AdminSignInResult> {
  const headerList = await headers();
  const ip = getClientIp(headerList);

  const byIp = await checkRateLimit(`login:admin:${ip}`, 8, 900);
  if (!byIp.allowed) return tooMany(byIp.retryAfterSeconds);
  const byAccount = await checkRateLimit(`login:admin-account:${email}`, 10, 3600);
  if (!byAccount.allowed) return tooMany(byAccount.retryAfterSeconds);

  // Same message for an unknown email and a wrong password.
  if (!(await verifyStaffPassword(email, password))) return { ok: false, message: 'Invalid email or password.' };

  const secret = adminTotpSecret(email);
  if (secret) {
    if (!code.trim()) {
      return { ok: false, needsCode: true, message: 'Enter the 6-digit code from your authenticator app.' };
    }
    if (!verifyTotp(secret, code)) {
      return { ok: false, needsCode: true, message: "That code didn't work. Check the app and try again." };
    }
  }

  const token = await createAdminSessionToken(email);
  (await cookies()).set(ADMIN_SESSION_COOKIE, token, adminSessionCookieOptions());

  await recordStaffSignIn(email).catch(() => undefined);

  const alert = adminSignInAlertEmail({ at: new Date(), ip, userAgent: headerList.get('user-agent') ?? 'Unknown' });
  await sendEmail(email, alert.subject, alert.html).catch(() => false);

  return { ok: true };
}
