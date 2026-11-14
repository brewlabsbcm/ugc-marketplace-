import 'server-only';
import { cookies, headers } from 'next/headers';
import { after } from 'next/server';
import { INVALID_LOGIN_MESSAGE } from '@/lib/auth/messages';
import { getOwnerEmails, recordStaffSignIn, verifyStaffPassword } from '@/lib/admin/staff';
import {
  ADMIN_CODE_COOKIE,
  ADMIN_SESSION_COOKIE,
  adminSessionCookieOptions,
  createAdminSessionToken,
  createLoginCodeToken,
  loginCodeCookieOptions,
  verifyLoginCodeToken,
} from '@/lib/admin/session';
import { emailCodesEnabled, hashLoginCode, loginCodeMatches, newLoginCode } from '@/lib/admin/loginCode';
import { adminLoginCodeEmail, adminSignInAlertEmail } from '@/lib/emails/admin';
import { sendEmail } from '@/lib/email';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export type AdminSignInResult =
  | { ok: true }
  | { ok: false; message: string; needsCode?: boolean; codeSent?: boolean };

function tooMany(retryAfterSeconds: number): AdminSignInResult {
  const minutes = Math.ceil(retryAfterSeconds / 60);
  return { ok: false, message: `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.` };
}

/** Emails a new code and keeps its hash in the code cookie. */
async function sendCode(email: string, ip: string): Promise<AdminSignInResult> {
  const sends = await checkRateLimit(`login:admin-code-send:${email}`, 5, 900);
  if (!sends.allowed) return tooMany(sends.retryAfterSeconds);

  const { code, id } = newLoginCode();
  const message = adminLoginCodeEmail({ code, ip });
  let sent = await sendEmail(email, message.subject, message.html).catch(() => false);
  if (!sent && process.env.NODE_ENV !== 'production') {
    // Local development without Resend: the code goes to the terminal.
    console.warn(`[admin] sign-in code for ${email}: ${code}`);
    sent = true;
  }
  if (!sent) {
    return {
      ok: false,
      message: 'We couldn’t email your sign-in code. Try again in a minute; if it keeps failing, check email sending in Vercel (RESEND_API_KEY, RESEND_FROM_EMAIL).',
    };
  }

  (await cookies()).set(ADMIN_CODE_COOKIE, await createLoginCodeToken(email, id, hashLoginCode(email, id, code)), loginCodeCookieOptions());
  return { ok: false, needsCode: true, codeSent: true, message: `We emailed a 6-digit code to ${email}. It works for 10 minutes.` };
}

/**
 * The one admin sign-in check, for /admin/login and the shared /login
 * (security audit H-3). Limits attempts per IP and per admin account, in
 * the shared counter (lib/rate-limit.ts), so spreading guesses across IPs
 * or Vercel instances doesn't get around them. Once the password is right
 * it emails a 6-digit code (lib/admin/loginCode.ts), and the next submit
 * must carry it. Emails every owner on each successful sign-in. Sets the
 * session cookie; the caller redirects.
 */
export async function signInAdmin(
  email: string,
  password: string,
  code: string,
  options: { resend?: boolean } = {}
): Promise<AdminSignInResult> {
  const headerList = await headers();
  const ip = getClientIp(headerList);

  const byIp = await checkRateLimit(`login:admin:${ip}`, 12, 900);
  if (!byIp.allowed) return tooMany(byIp.retryAfterSeconds);
  // Per account and IP together: a stranger guessing at an admin's email
  // from elsewhere can't lock the real admin out (the emailed code is what
  // stops a guessed password on its own).
  const byAccount = await checkRateLimit(`login:admin-account:${email}:${ip}`, 15, 3600);
  if (!byAccount.allowed) return tooMany(byAccount.retryAfterSeconds);

  // The same message as every other wrong login on /login.
  if (!(await verifyStaffPassword(email, password))) return { ok: false, message: INVALID_LOGIN_MESSAGE };

  const jar = await cookies();
  if (emailCodesEnabled()) {
    if (options.resend || !code.trim()) return sendCode(email, ip);

    const pending = jar.get(ADMIN_CODE_COOKIE)?.value;
    const token = pending ? await verifyLoginCodeToken(pending) : null;
    if (!token || token.email !== email) {
      return { ok: false, needsCode: true, message: 'That code has expired. Press “Send a new code”.' };
    }
    // Five tries per code, then it's dead and a new one is needed.
    const tries = await checkRateLimit(`login:admin-code-try:${token.id}`, 5, 600);
    if (!tries.allowed) {
      jar.delete(ADMIN_CODE_COOKIE);
      return { ok: false, needsCode: true, message: 'Too many wrong codes. Press “Send a new code”.' };
    }
    if (!loginCodeMatches(email, token.id, code, token.codeHash)) {
      return { ok: false, needsCode: true, message: "That code didn't work. Check the email and try again." };
    }
    jar.delete(ADMIN_CODE_COOKIE);
  }

  const session = await createAdminSessionToken(email);
  jar.set(ADMIN_SESSION_COOKIE, session, adminSessionCookieOptions());

  after(() => recordStaffSignIn(email).catch(() => undefined));

  // Every sign-in is emailed to all owners (never Slack), so one nobody made is noticed.
  const alert = adminSignInAlertEmail({ who: email, at: new Date(), ip, userAgent: headerList.get('user-agent') ?? 'Unknown' });
  after(async () => {
    const owners = await getOwnerEmails().catch(() => [email]);
    await Promise.all(owners.map((to) => sendEmail(to, alert.subject, alert.html, { internal: true }).catch(() => false)));
  });

  return { ok: true };
}
