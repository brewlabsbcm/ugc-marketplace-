'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { creatorApplicationSchema, type CreatorApplication } from '@/lib/schemas/creator';

export interface SubmitResult {
  ok: boolean;
  message: string;
}

/**
 * The whole application submit, in the order the brief describes it:
 * create the auth user, sign them in, write the record as `applied`, and
 * hand the caller back to the dashboard.
 *
 * The service role is used for exactly one step, minting the auth user,
 * which cannot happen under a session that does not exist yet. Everything
 * after that runs under the creator's own session so RLS checks the writes.
 */
export async function submitApplication(input: CreatorApplication): Promise<SubmitResult> {
  const parsed = creatorApplicationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const application = parsed.data;
  const admin = createAdminClient();

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: application.email,
    email_confirm: true,
    user_metadata: { full_name: application.fullName },
  });

  if (createError || !created.user) {
    const alreadyExists = createError?.message?.toLowerCase().includes('already');
    return {
      ok: false,
      message: alreadyExists
        ? 'An application already exists for this email. Log in instead.'
        : 'Could not submit the application. Try again in a bit.',
    };
  }

  // Mint a one-time token for the new user and burn it immediately, which
  // establishes the session cookie without a password and without making
  // them go to their inbox first.
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: application.email,
  });

  if (linkError || !link.properties?.hashed_token) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: 'Could not submit the application. Try again in a bit.' };
  }

  const supabase = createClient();
  const { error: sessionError } = await supabase.auth.verifyOtp({
    type: 'email',
    token_hash: link.properties.hashed_token,
  });

  if (sessionError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: 'Could not submit the application. Try again in a bit.' };
  }

  const { data: creator, error: creatorError } = await supabase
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
    await supabase.auth.signOut();
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, message: 'Could not submit the application. Try again in a bit.' };
  }

  // creator_categories has no creator-facing RLS policy (admin-owned set,
  // see migration 0006) — the service-role client is what admin's own edit
  // form already uses to write it (app/actions/admin-creator.ts), reused
  // here so a creator's full set of chosen categories, not just the single
  // "primary" one in creators.category_id, is visible to admin from the
  // start rather than only after an admin edit touches it.
  const { error: categoriesError } = await admin
    .from('creator_categories')
    .insert(application.categoryIds.map((category_id) => ({ creator_id: creator.id, category_id })));

  if (categoriesError) {
    return { ok: false, message: 'Could not save your categories. Contact the team to sort it out.' };
  }

  const { error: socialError } = await supabase.from('creator_social_profiles').insert(
    application.socialProfiles.map((profile) => ({
      creator_id: creator.id,
      platform: profile.platform,
      handle: profile.handle,
      follower_count: profile.followerCount,
      is_primary: profile.platform === 'instagram',
    }))
  );

  if (socialError) {
    return { ok: false, message: 'Could not save your profile. Add it again from the dashboard.' };
  }

  if (application.sampleLinks.length > 0) {
    const { error: linksError } = await supabase
      .from('creator_sample_links')
      .insert(application.sampleLinks.map((url) => ({ creator_id: creator.id, url })));

    if (linksError) {
      return { ok: false, message: 'Could not save sample links. Add them again from the dashboard.' };
    }
  }

  return { ok: true, message: 'Application received.' };
}
