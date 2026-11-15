'use server';

import { cookies, headers } from 'next/headers';
import { readSignedValue } from '@/lib/admin/session';
import { IG_CLAIM_COOKIE } from '@/lib/instagramCookies';
import { after } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { creatorApplicationSchema, type CreatorApplication } from '@/lib/schemas/creator';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { sendEmail } from '@/lib/email';
import { applicationReceivedEmail } from '@/lib/emails/creator';
import { newCreatorApplicationUpdate } from '@/lib/teamUpdates';
import { adminLink, notifyTeam } from '@/lib/notifyTeam';
import { ROUTES } from '@/lib/routes';
import { findEmailUse } from '@/lib/emailUse';
import { emailAlreadyRegisteredEmail } from '@/lib/emails/account';
import { EMAIL_TAKEN_MESSAGE } from '@/lib/auth/messages';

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

  const received: SubmitResult = { ok: true, message: 'Application received.' };

  // One email, one role (lib/emailUse.ts). The form gives the same reply
  // for a taken email as for a new one, so it can't be used to find out who
  // is registered; the owner of the inbox is told instead.
  if (await findEmailUse(application.email)) {
    after(() => notifyRegistered(application.email));
    return { ok: false, message: EMAIL_TAKEN_MESSAGE };
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: application.email,
    email_confirm: true,
    user_metadata: { full_name: application.fullName },
  });

  if (createError || !created.user) {
    // An auth login with this email but no creator, brand or admin record
    // behind it: treated as taken, with the same reply.
    if (createError?.message?.toLowerCase().includes('already')) {
      after(() => notifyRegistered(application.email));
      return { ok: false, message: EMAIL_TAKEN_MESSAGE };
    }
    return { ok: false, message: 'We couldn’t submit your application. Nothing was saved; try again in a minute.' };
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
    return { ok: false, message: 'We couldn’t submit your application. Nothing was saved; try again in a minute.' };
  }

  const { error: categoriesError } = await admin
    .from('creator_categories')
    .insert(application.categoryIds.map((category_id) => ({ creator_id: creator.id, category_id })));

  if (categoriesError) {
    await rollback();
    return { ok: false, message: 'We couldn’t submit your application. Nothing was saved; try again in a minute.' };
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
    return { ok: false, message: 'We couldn’t submit your application. Nothing was saved; try again in a minute.' };
  }

  // Verified Instagram from "Verify with Instagram" on the form: linked to
  // the new creator, and their Instagram row takes the verified handle and
  // follower count.
  const claim = await readSignedValue((await cookies()).get(IG_CLAIM_COOKIE)?.value, 'ig_claim');
  if (claim) {
    const { data: linked } = await admin
      .from('creator_instagram')
      .update({ creator_id: creator.id, claim_token: null })
      .eq('claim_token', claim)
      .is('creator_id', null)
      .select('username, followers_count')
      .maybeSingle();
    if (linked) {
      await admin
        .from('creator_social_profiles')
        .update({ handle: linked.username, follower_count: linked.followers_count })
        .eq('creator_id', creator.id)
        .eq('platform', 'instagram');
    }
    (await cookies()).delete(IG_CLAIM_COOKIE);
  }

  if (application.sampleLinks.length > 0) {
    const { error: linksError } = await admin
      .from('creator_sample_links')
      .insert(application.sampleLinks.map((url) => ({ creator_id: creator.id, url })));

    if (linksError) {
      await rollback();
      return { ok: false, message: 'We couldn’t submit your application. Nothing was saved; try again in a minute.' };
    }
  }

  // After the reply: the applicant doesn't wait on email or Slack.
  const link = await adminLink(`${ROUTES.admin.creators}/${creator.id}`);
  after(async () => {
    const { subject, html } = applicationReceivedEmail(application.fullName);
    await sendEmail(application.email, subject, html);
    await notifyTeam(newCreatorApplicationUpdate(application.fullName, link));
  });

  return received;
}

async function notifyRegistered(email: string) {
  const { subject, html } = emailAlreadyRegisteredEmail('creator application');
  await sendEmail(email, subject, html);
}
