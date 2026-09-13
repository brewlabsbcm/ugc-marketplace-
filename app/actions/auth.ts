'use server';

import { z } from 'zod';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ROUTES } from '@/lib/routes';

const emailSchema = z.string().trim().toLowerCase().email("That email doesn't look right.");

export interface ActionResult {
  ok: boolean;
  message: string;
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
 * Always reports success regardless of whether the email has an account —
 * matches `resetPasswordForEmail`'s own behavior (it never reveals which
 * emails are registered), so there's nothing to special-case here the way
 * `shouldCreateUser: false` used to for the old sign-in link.
 */
export async function sendPasswordResetLink(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(formData.get('email'));
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const origin = headers().get('origin') ?? '';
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

  return { ok: true, message: "If an account exists for that email, we've sent a reset link." };
}

export async function signOut() {
  const supabase = createClient();
  await supabase.auth.signOut();
  redirect(ROUTES.home);
}
