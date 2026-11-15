'use server';

import { z } from 'zod';
import { headers } from 'next/headers';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { brandSignedUpUpdate } from '@/lib/teamUpdates';
import { adminLink, notifyTeam } from '@/lib/notifyTeam';
import { ROUTES } from '@/lib/routes';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { findEmailUse } from '@/lib/emailUse';
import { EMAIL_TAKEN_MESSAGE } from '@/lib/auth/messages';
import { sendEmail } from '@/lib/email';
import { emailAlreadyRegisteredEmail } from '@/lib/emails/account';
import { getAuthUserId } from '@/lib/auth/current';

export interface BrandAuthResult {
  ok: boolean;
  message: string;
}

const signUpSchema = z.object({
  name: z.string().trim().min(2, 'Company name is required.').max(120),
  contactEmail: z.string().trim().toLowerCase().email("That email doesn't look right."),
  contactPhone: z.string().trim().max(20).optional(),
});

const passwordSchema = z.string().min(8, 'At least 8 characters.');

/**
 * Self-serve signup — no admin account-creation step at all, replacing the
 * old "fill out a lead form, wait for a human to type your login into
 * BrandForm.tsx" path with an instantly-active account. Same shape as a
 * creator's own signup: no password is set here — `createUser` is called
 * without one, exactly like a creator application — a recovery link is
 * emailed instead, and the account isn't actually usable until that link
 * is used to set a password (app/brand/create-password). The real gate in
 * this product is, and stays, brief review (updateBrief in
 * app/actions/brief.ts) — a self-serve account on its own can't put
 * anything in front of a creator, so there's no quality-control reason to
 * also gate account creation behind a human.
 */
export async function brandSignUp(_prev: BrandAuthResult | null, formData: FormData): Promise<BrandAuthResult> {
  const ip = getClientIp(await headers());
  const rateLimit = await checkRateLimit(`signup:brand:${ip}`, 5, 3600);
  if (!rateLimit.allowed) {
    const minutes = Math.ceil(rateLimit.retryAfterSeconds / 60);
    return { ok: false, message: `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.` };
  }

  const parsed = signUpSchema.safeParse({
    name: formData.get('name'),
    contactEmail: formData.get('contactEmail'),
    contactPhone: formData.get('contactPhone') || undefined,
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  // The same reply whether or not the email already has an account, so
  // the form can't be used to find out who's registered (audit L-3).
  const done: BrandAuthResult = {
    ok: true,
    message: 'Thanks. BCN checks every new brand account. Once yours is approved, we’ll email you a link to set your password.',
  };

  const admin = createAdminClient();

  // One email, one role (lib/emailUse.ts). A taken email gets the same
  // reply as a new one, so the form can't be used to find out who is
  // registered; the owner of the inbox is told instead.
  const notifyRegistered = () =>
    after(async () => {
      const { subject, html } = emailAlreadyRegisteredEmail('brand sign-up');
      await sendEmail(parsed.data.contactEmail, subject, html);
    });
  if (await findEmailUse(parsed.data.contactEmail)) {
    notifyRegistered();
    return { ok: false, message: EMAIL_TAKEN_MESSAGE };
  }

  // No password, and no working account yet (audit M-6, M-10): the brand
  // starts inactive, BCN is told, and the set-up link is only emailed when
  // BCN activates it (updateBrand in app/actions/brand.ts). Only the real
  // owner of the email can use that link.
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: parsed.data.contactEmail,
    email_confirm: true,
  });

  if (createError || !created.user) {
    if (createError?.message?.toLowerCase().includes('already')) {
      notifyRegistered();
      return { ok: false, message: EMAIL_TAKEN_MESSAGE };
    }
    return { ok: false, message: 'We couldn’t create your account. Nothing was saved; try again in a minute.' };
  }

  const { error: brandError } = await admin.from('brands').insert({
    auth_user_id: created.user.id,
    name: parsed.data.name,
    contact_email: parsed.data.contactEmail,
    contact_phone: parsed.data.contactPhone || null,
    status: 'inactive',
  });

  if (brandError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: 'We couldn’t create your account. Nothing was saved; try again in a minute.' };
  }

  const link = await adminLink(ROUTES.admin.brands);
  after(() => notifyTeam(brandSignedUpUpdate(parsed.data.name, parsed.data.contactEmail, parsed.data.contactPhone, link)));

  return done;
}

/**
 * Sets (or changes) a brand's password — the mandatory first-time setup
 * right after self-serve signup, reached via the emailed recovery link
 * (same mechanism as a creator's app/actions/creator-settings.ts:
 * setCreatorPassword). Runs under the brand's own session —
 * `supabase.auth.updateUser` only ever touches the caller's own identity.
 */
export async function setBrandPassword(newPassword: string): Promise<BrandAuthResult> {
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();
  const userId = await getAuthUserId();
  if (!userId) return { ok: false, message: 'Your session has ended. Open the link in your email again.' };

  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { ok: false, message: passwordErrorMessage(error.message) };

  const { error: stampError } = await supabase
    .from('brands')
    .update({ password_set_at: new Date().toISOString() })
    .eq('auth_user_id', userId);
  if (stampError) return { ok: false, message: 'Your password is set, but we couldn’t finish setting up. Press the button again.' };

  redirect(ROUTES.brand.home);
}

/** Supabase's reasons, in words a person can act on. */
function passwordErrorMessage(reason: string): string {
  const r = reason.toLowerCase();
  if (r.includes('same') || r.includes('different')) return 'Choose a password you haven’t used here before.';
  if (r.includes('weak') || r.includes('short')) return 'That password is too easy to guess. Use at least 8 characters with a mix of letters and numbers.';
  return 'We couldn’t set that password. Try again.';
}
