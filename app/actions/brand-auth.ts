'use server';

import { z } from 'zod';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ADMIN_EMAILS } from '@/lib/admin/credentials';
import { sendEmail } from '@/lib/email';
import { brandWelcomeEmail, brandSignedUpNotifyAdminEmail } from '@/lib/emails/brand';
import { ROUTES } from '@/lib/routes';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export interface BrandAuthResult {
  ok: boolean;
  message: string;
}

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

const signUpSchema = z.object({
  name: z.string().trim().min(2, 'Company name is required.').max(120),
  contactEmail: z.string().trim().toLowerCase().email("That email doesn't look right."),
  contactPhone: z.string().trim().max(20).optional(),
});

const passwordSchema = z.string().min(8, 'At least 8 characters.');

/**
 * Password sign-in against Supabase Auth — same infrastructure as creator
 * magic links, different grant. Two ways a brand ends up with a password
 * to sign in with: self-serve signup below (they set it themselves, via an
 * emailed link, same shape as a creator's approval email), or admin
 * creating the account directly (app/actions/brand.ts) and handing over
 * credentials.
 */
export async function brandSignIn(_prev: BrandAuthResult | null, formData: FormData): Promise<BrandAuthResult> {
  const ip = getClientIp(await headers());
  const rateLimit = await checkRateLimit(`login:brand:${ip}`, 10, 600);
  if (!rateLimit.allowed) {
    const minutes = Math.ceil(rateLimit.retryAfterSeconds / 60);
    return { ok: false, message: `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.` };
  }

  const parsed = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  const invalid: BrandAuthResult = { ok: false, message: 'Invalid email or password.' };
  if (!parsed.success) return invalid;

  const supabase = createClient();
  const { data: signedIn, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !signedIn.user) return invalid;

  const { data: brand } = await supabase
    .from('brands')
    .select('status')
    .eq('auth_user_id', signedIn.user.id)
    .maybeSingle();

  if (!brand) {
    await supabase.auth.signOut();
    return invalid;
  }

  if (brand.status !== 'active') {
    await supabase.auth.signOut();
    return { ok: false, message: 'This account is inactive. Contact BCN.' };
  }

  redirect(ROUTES.brand.home);
}

/**
 * Self-serve signup — no admin account-creation step at all, replacing the
 * old "fill out a lead form, wait for a human to type your login into
 * BrandForm.tsx" path with an instantly-active account. Same shape as a
 * creator's own signup: no password is set here — `createUser` is called
 * without one, exactly like a creator application — a recovery link is
 * emailed instead, and the account isn't actually usable until that link
 * is used to set a password (app/brand/create-password). The real gate in
 * this product is, and stays, brief review (reviewBrandBrief in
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

  const admin = createAdminClient();

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: parsed.data.contactEmail,
    email_confirm: true,
  });

  if (createError || !created.user) {
    const exists = createError?.message?.toLowerCase().includes('already');
    return {
      ok: false,
      message: exists ? 'An account with that email already exists — try logging in instead.' : 'Could not create your account. Try again.',
    };
  }

  const { error: brandError } = await admin.from('brands').insert({
    auth_user_id: created.user.id,
    name: parsed.data.name,
    contact_email: parsed.data.contactEmail,
    contact_phone: parsed.data.contactPhone || null,
    status: 'active',
  });

  if (brandError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: 'Could not create your account. Try again.' };
  }

  const origin = (await headers()).get('origin') ?? '';
  const { data: link } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email: parsed.data.contactEmail,
    options: { redirectTo: `${origin}/auth/callback?next=${ROUTES.brand.createPassword}` },
  });

  const actionLink = link?.properties?.action_link;
  if (actionLink) {
    const welcome = brandWelcomeEmail(parsed.data.name, actionLink);
    await sendEmail(parsed.data.contactEmail, welcome.subject, welcome.html);
  }

  const notify = brandSignedUpNotifyAdminEmail({
    companyName: parsed.data.name,
    email: parsed.data.contactEmail,
    phone: parsed.data.contactPhone,
  });
  await Promise.all(ADMIN_EMAILS.map((adminEmail) => sendEmail(adminEmail, notify.subject, notify.html)));

  return { ok: true, message: "Account created — check your email for a link to set your password." };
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
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: 'Not permitted.' };

  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { ok: false, message: 'Could not set that password.' };

  const { error: stampError } = await supabase
    .from('brands')
    .update({ password_set_at: new Date().toISOString() })
    .eq('auth_user_id', user.id);
  if (stampError) return { ok: false, message: 'Password set, but something went wrong saving that — try again.' };

  redirect(ROUTES.brand.home);
}
