'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getApprovedCreator } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { creatorProfileSchema, type CreatorProfile } from '@/lib/schemas/creator';
import { ROUTES } from '@/lib/routes';

export interface SaveResult {
  ok: boolean;
  message: string;
}

const SAVE_FAILED = 'We couldn’t save your profile. Your changes are still on the page; try again.';

/**
 * Saves the creator's profile. Every set is synced add-first, remove-last:
 * new rows go in before old ones come out, so a failure part way leaves
 * the old profile in place instead of an empty one. (It used to delete
 * everything, then insert, and a failed insert lost the creator's links.)
 *
 * Categories go to creator_categories, the list admin reads and filters
 * by; creators.category_id keeps the first one for older screens. That
 * table has no creator policy, so it's written with the service role,
 * scoped to this creator's own id.
 */
export async function saveProfile(input: CreatorProfile): Promise<SaveResult> {
  const parsed = creatorProfileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const profile = parsed.data;
  const creatorId = creator.id;
  const supabase = createClient();
  const admin = createAdminClient();

  const { error } = await supabase
    .from('creators')
    .update({
      bio: profile.bio,
      category_id: profile.categoryIds[0],
      content_styles: profile.contentStyles,
      languages: profile.languages,
    })
    .eq('id', creatorId);
  if (error) return { ok: false, message: SAVE_FAILED };

  // Categories.
  const { error: categoryAddError } = await admin
    .from('creator_categories')
    .upsert(
      profile.categoryIds.map((category_id) => ({ creator_id: creatorId, category_id })),
      { onConflict: 'creator_id,category_id', ignoreDuplicates: true }
    );
  if (categoryAddError) return { ok: false, message: SAVE_FAILED };
  const { error: categoryRemoveError } = await admin
    .from('creator_categories')
    .delete()
    .eq('creator_id', creatorId)
    .not('category_id', 'in', `(${profile.categoryIds.join(',')})`);
  if (categoryRemoveError) return { ok: false, message: SAVE_FAILED };

  // Social profiles: one per platform (unique creator_id, platform).
  const { error: socialError } = await supabase.from('creator_social_profiles').upsert(
    profile.socialProfiles.map((p) => ({
      creator_id: creatorId,
      platform: p.platform,
      handle: p.handle,
      follower_count: p.followerCount,
      is_primary: p.platform === 'instagram',
    })),
    { onConflict: 'creator_id,platform' }
  );
  if (socialError) return { ok: false, message: 'We couldn’t save your social profiles. Check each handle and try again.' };
  const keptPlatforms = profile.socialProfiles.map((p) => p.platform);
  const { error: socialRemoveError } = await supabase
    .from('creator_social_profiles')
    .delete()
    .eq('creator_id', creatorId)
    .not('platform', 'in', `(${keptPlatforms.join(',')})`);
  if (socialRemoveError) return { ok: false, message: SAVE_FAILED };

  // Sample links.
  const { data: existingLinks, error: linksReadError } = await supabase
    .from('creator_sample_links')
    .select('id, url')
    .eq('creator_id', creatorId);
  if (linksReadError) return { ok: false, message: SAVE_FAILED };
  const existingUrls = new Set(existingLinks.map((l) => l.url));
  const toAdd = profile.sampleLinks.filter((url) => !existingUrls.has(url));
  if (toAdd.length > 0) {
    const { error: linkError } = await supabase
      .from('creator_sample_links')
      .insert(toAdd.map((url) => ({ creator_id: creatorId, url })));
    if (linkError) return { ok: false, message: 'We couldn’t save your sample links. Check each link and try again.' };
  }
  const keptUrls = new Set(profile.sampleLinks);
  const toRemove = existingLinks.filter((l) => !keptUrls.has(l.url)).map((l) => l.id);
  if (toRemove.length > 0) {
    const { error: removeError } = await supabase.from('creator_sample_links').delete().in('id', toRemove);
    if (removeError) return { ok: false, message: SAVE_FAILED };
  }

  revalidatePath(ROUTES.creator.profile);
  return { ok: true, message: 'Profile saved.' };
}
