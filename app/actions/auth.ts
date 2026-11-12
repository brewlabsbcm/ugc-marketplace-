'use server';

import { z } from 'zod';
import { headers } from 'next/headers';
import { siteOrigin } from '@/lib/siteUrl';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ROUTES } from '@/lib/routes';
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
 * Primary creator login — email + password, same shape as any normal app
 * login (see the 2026-09-14 correction in DECISIONS.md: creators used to
 * have no password and had to request a fresh magic link every single
 * time). Called directly from a click handler, not a <form action> — it
 * doesn't redirect itself, the caller navigates on success, since a server
 * action ending in redirect() breaks when invoked as a plain function.
 */
export async function loginWithPassword(email: string, password: string): Promise<ActionResult> {
  const ip = getClientIp(await headers());
  const rateLimit = await checkRateLimit(`login:creator:${ip}`, 10, 600);
  if (!rateLimit.allowed) return tooManyAttempts(rateLimit.retryAfterSeconds);

  const parsedEmail = emailSchema.safeParse(email);
  if (!parsedEmail.success) return { ok: false, message: parsedEmail.error.issues[0].message };
  if (!password) return { ok: false, message: 'Enter your password.' };

  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: parsedEmail.data, password });
  if (error) return { ok: false, message: 'Incorrect email or password.' };

  return { ok: true, message: 'Signed in.' };
}

/**
 * Forgot-password: emails a recovery link (the only email-triggered sign-in
 * link left in the app — routine logins use a password now, not this).
 * Lands on /auth/callback same as the old magic link did, which then sends
 * them to /creator/reset-password to actually set the new one.
 *
 * Always reports success regardless of whether the email has an account, or
 * has one but isn't `approved` yet — matches `resetPasswordForEmail`'s own
 * behavior (it never reveals which emails are registered). An applicant's
 * auth account exists from the moment they apply (see app/actions/
 * application.ts), so without the status check below this would be a way
 * for an unapproved creator to set a password and log in, bypassing review
 * entirely — see DECISIONS.md 2026-09-16. The two skip cases return the
 * exact same success message as a real send so neither is distinguishable
 * from the outside.
 */
export async function sendPasswordResetLink(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ip = getClientIp(await headers());
  const rateLimit = await checkRateLimit(`reset:${ip}`, 3, 600);
  if (!rateLimit.allowed) return tooManyAttempts(rateLimit.retryAfterSeconds);

  const parsed = emailSchema.safeParse(formData.get('email'));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const genericSuccess: ActionResult = { ok: true, message: "If an account exists for that email, we've sent a reset link." };

  const admin = createAdminClient();
  const { data: creator } = await admin.from('creators').select('status').eq('email', parsed.data).maybeSingle();
  if (!creator || creator.status !== 'approved') return genericSuccess;

  const origin = await siteOrigin();
  const supabase = createClient();

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${origin}/auth/callback?next=${ROUTES.creator.resetPassword}`,
  });

  if (error) {
    if (error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit' || error.status === 429) {
      return { ok: false, message: 'Too many attempts. Wait a few minutes and try again.' };
    }
    return { ok: false, message: 'Could not send that link. Try again in a bit.' };
  }

  return genericSuccess;
}

export async function signOut() {
  const supabase = createClient();
  await supabase.auth.signOut();
  redirect(ROUTES.home);
}
