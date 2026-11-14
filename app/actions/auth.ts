'use server';

import { z } from 'zod';
import { cookies, headers } from 'next/headers';
import { siteOrigin } from '@/lib/siteUrl';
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
    message: 'If that email has an account, a reset link is on its way. It works once, for one hour. Check spam if it hasn’t arrived in a few minutes.',
  };

  const admin = createAdminClient();
  const [{ data: creator }, { data: brand }] = await Promise.all([
    admin.from('creators').select('status').eq('email', parsed.data).maybeSingle(),
    admin.from('brands').select('status, password_set_at').eq('contact_email', parsed.data).maybeSingle(),
  ]);
  const creatorCanReset = creator?.status === 'approved';
  const brandCanReset = brand?.status === 'active' && Boolean(brand.password_set_at);
  if (!creatorCanReset && !brandCanReset) return genericSuccess;

  const origin = await siteOrigin();
  const supabase = createClient();

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${origin}/auth/callback?next=${ROUTES.resetPassword}`,
  });

  if (error) {
    if (error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit' || error.status === 429) {
      return { ok: false, message: 'Too many attempts. Wait a few minutes and try again.' };
    }
    return { ok: false, message: 'We couldn’t send the link just now. Try again in a minute.' };
  }

  return genericSuccess;
}

export async function signOut() {
  const supabase = createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(ROLE_HINT_COOKIE);
  redirect(loginUrl(undefined, 'signed_out'));
}
