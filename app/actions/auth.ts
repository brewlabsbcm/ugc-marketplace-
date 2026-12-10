'use server';

import { sendStaffPasswordReset } from '@/lib/admin/staffReset';
import { setFlash } from '@/lib/flash';
import { z } from 'zod';
import { cookies, headers } from 'next/headers';
import { passwordLink } from '@/lib/auth/passwordLink';
import { sendEmail } from '@/lib/email';
import { creatorResetEmail } from '@/lib/emails/creator';
import { brandResetEmail } from '@/lib/emails/brand';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ROUTES, loginUrl } from '@/lib/routes';
import { ROLE_HINT_COOKIE } from '@/lib/admin/session';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const emailSchema = z.string().trim().toLowerCase().email("That email doesn't look right.");

export interface ActionResult {
  ok: boolean;
  message: string;
  /** Admin sign-in only: the password was right, now ask for the code
   *  emailed to the admin. */
  needsCode?: boolean;
  /** Admin sign-in only: a code was just emailed (shown as a notice, not
   *  an error). */
  codeSent?: boolean;
}

function tooManyAttempts(retryAfterSeconds: number): ActionResult {
  const minutes = Math.ceil(retryAfterSeconds / 60);
  return { ok: false, message: `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.` };
}

/**
 * Forgot password, for creators and brands. Emails a reset link that lands
 * on /auth/callback, then /creator/reset-password, which sets the new one.
 *
 * Always gives the same reply, whether or not the email has an account, so
 * the form can't be used to find out who is registered. Only an approved
 * creator or an active brand that has set a password before gets a link:
 * an applicant has a login from the moment they apply, and without this an
 * unapproved creator could set a password and skip review (DECISIONS.md
 * 2026-09-16).
 */
export async function sendPasswordResetLink(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ip = getClientIp(await headers());
  const rateLimit = await checkRateLimit(`reset:${ip}`, 3, 600);
  if (!rateLimit.allowed) return tooManyAttempts(rateLimit.retryAfterSeconds);

  const parsed = emailSchema.safeParse(formData.get('email'));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const genericSuccess: ActionResult = {
    ok: true,
    message: 'If that email has an account, a reset link is on its way. It works once. Check spam if it hasn’t arrived in a few minutes.',
  };

  // Staff first: same reply, but the link goes to the staff set-password page.
  const staff = await sendStaffPasswordReset(parsed.data);
  if (staff.wasStaff) return staff.sent ? genericSuccess : { ok: false, message: 'We couldn’t send the link just now. Try again in a minute.' };

  const admin = createAdminClient();
  const [{ data: creator }, { data: brand }] = await Promise.all([
    admin.from('creators').select('status, full_name').eq('email', parsed.data).maybeSingle(),
    admin.from('brands').select('status, password_set_at, name').eq('contact_email', parsed.data).maybeSingle(),
  ]);
  const creatorCanReset = creator?.status === 'approved';
  const brandCanReset = brand?.status === 'active' && Boolean(brand.password_set_at);
  if (!creatorCanReset && !brandCanReset) return genericSuccess;

  // Our own email with a link straight to /auth/callback (lib/auth/passwordLink),
  // not Supabase's reset email: that one only works in the browser that
  // asked for it, and goes out through Supabase's own mail, not ours.
  const perEmail = await checkRateLimit(`reset:${parsed.data}`, 3, 3600);
  if (!perEmail.allowed) return genericSuccess;

  const link = await passwordLink(admin, parsed.data, ROUTES.resetPassword);
  if (!link) return { ok: false, message: 'We couldn’t send the link just now. Try again in a minute.' };

  const mail = creatorCanReset
    ? creatorResetEmail(creator?.full_name ?? '', link)
    : brandResetEmail(brand?.name ?? '', link);
  const sent = await sendEmail(parsed.data, mail.subject, mail.html).catch(() => false);
  if (!sent) return { ok: false, message: 'We couldn’t send the link just now. Try again in a minute.' };

  return genericSuccess;
}

export async function signOut() {
  const supabase = createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(ROLE_HINT_COOKIE);
  await setFlash('info', 'Logged out', 'See you soon.');
  redirect(loginUrl(undefined, 'signed_out'));
}
