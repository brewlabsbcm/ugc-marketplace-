'use server';

import { headers } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';
import { creatorApplicationSchema, type CreatorApplication } from '@/lib/schemas/creator';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { sendEmail } from '@/lib/email';
import { applicationReceivedEmail } from '@/lib/emails/creator';
import { newCreatorApplicationUpdate } from '@/lib/teamUpdates';
import { adminLink, notifyTeam } from '@/lib/notifyTeam';
import { ROUTES } from '@/lib/routes';
import { EMAIL_TAKEN_PUBLIC, findEmailUse } from '@/lib/emailUse';

export interface SubmitResult {
  ok: boolean;
  message: string;
}

// 5 submissions per 10 minutes per IP — generous enough to cover someone
// fixing validation errors and resubmitting a few times, tight enough to
// stop a script from spamming account creation. See lib/rate-limit.ts for
// why this is a real but imperfect stop-gap on Vercel's serverless runtime.
const RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW_SECONDS = 600;

/**
 * The whole application submit. No session is established here anymore —
 * an applicant isn't logged in at any point while `applied`/`in_review`; the
 * account only becomes reachable once admin approves (app/actions/review.ts
 * emails a one-time link that establishes their first session). Every write
 * below goes through the service-role client because of that — there's no
 * creator session left to authenticate an RLS-bound write with, the way the
 * old magic-link-then-insert version relied on. See the 2026-09-16 entry in
 * DECISIONS.md for why the old auto-login-on-apply approach was dropped.
 */
export async function submitApplication(input: CreatorApplication): Promise<SubmitResult> {
  const ip = getClientIp(await headers());
  const rateLimit = await checkRateLimit(`apply:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_SECONDS);
  if (!rateLimit.allowed) {
    const minutes = Math.ceil(rateLimit.retryAfterSeconds / 60);
    return { ok: false, message: `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.` };
  }

  const parsed = creatorApplicationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const application = parsed.data;
  const admin = createAdminClient();

  // One email, one role (lib/emailUse.ts): an admin's, a brand's or another
  // creator's email can't apply.
  if (await findEmailUse(application.email)) return { ok: false, message: EMAIL_TAKEN_PUBLIC };

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: application.email,
    email_confirm: true,
    user_metadata: { full_name: application.fullName },
  });

  if (createError || !created.user) {
    // Deliberately the same message regardless of *why* creation failed —
    // branching on "this email already exists" turns the form into an
    // account-enumeration oracle (an attacker can check which emails have
    // already applied). A genuine returning applicant is still pointed at
    // logging in, just without the app confirming their email specifically
    // is the reason.
    return { ok: false, message: EMAIL_TAKEN_PUBLIC };
  }

  // Deletes the auth user, which cascades to the creators row and
  // everything under it (creator_categories, creator_social_profiles,
  // creator_sample_links all reference creators.id with on delete cascade —
  // migrations 0001, 0006). One call cleans up whatever partial state
  // exists, regardless of which step failed.
  const rollback = () => admin.auth.admin.deleteUser(created.user.id);

  const { data: creator, error: creatorError } = await admin
    .from('creators')
    .insert({
      auth_user_id: created.user.id,
      full_name: application.fullName,
      city: application.city,
      phone: application.phone,
      email: application.email,
      gender: application.gender,
      age_group: application.ageGroup,
      referred_by: application.referredBy || null,
      category_id: application.categoryIds[0],
      content_styles: application.contentStyles,
      languages: application.languages,
      equipment: application.equipment,
      turnaround: application.turnaround,
      // No longer collected at application — a creator's rate is set later
      // (profile, or admin edit), not asked upfront. See migration 0013.
      rate_band: null,
      status: 'applied',
    })
    .select('id')
    .single();

  if (creatorError || !creator) {
    await rollback();
    return { ok: false, message: 'Could not submit the application. Try again in a bit.' };
  }

  const { error: categoriesError } = await admin
    .from('creator_categories')
    .insert(application.categoryIds.map((category_id) => ({ creator_id: creator.id, category_id })));

  if (categoriesError) {
    await rollback();
    return { ok: false, message: 'Could not submit the application. Try again in a bit.' };
  }

  const { error: socialError } = await admin.from('creator_social_profiles').insert(
    application.socialProfiles.map((profile) => ({
      creator_id: creator.id,
      platform: profile.platform,
      handle: profile.handle,
      follower_count: profile.followerCount,
      is_primary: profile.platform === 'instagram',
    }))
  );

  if (socialError) {
    await rollback();
    return { ok: false, message: 'Could not submit the application. Try again in a bit.' };
  }

  if (application.sampleLinks.length > 0) {
    const { error: linksError } = await admin
      .from('creator_sample_links')
      .insert(application.sampleLinks.map((url) => ({ creator_id: creator.id, url })));

    if (linksError) {
      await rollback();
      return { ok: false, message: 'Could not submit the application. Try again in a bit.' };
    }
  }

  const { subject, html } = applicationReceivedEmail(application.fullName);
  await sendEmail(application.email, subject, html);
  await notifyTeam(newCreatorApplicationUpdate(application.fullName, await adminLink(`${ROUTES.admin.creators}/${creator.id}`)));

  return { ok: true, message: 'Application received.' };
}

/**
 * Step 1 of the application checks the email straight away, so a creator
 * isn't told it's taken only after filling in every step. Rate limited
 * separately from submitting.
 */
export async function checkApplicationEmail(email: string): Promise<SubmitResult> {
  const ip = getClientIp(await headers());
  const rateLimit = await checkRateLimit(`apply-email:${ip}`, 20, 600);
  if (!rateLimit.allowed) return { ok: true, message: '' };
  if (typeof email !== 'string' || email.length > 320) return { ok: true, message: '' };
  return (await findEmailUse(email)) ? { ok: false, message: EMAIL_TAKEN_PUBLIC } : { ok: true, message: '' };
}
