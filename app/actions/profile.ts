'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { creatorProfileSchema, type CreatorProfile } from '@/lib/schemas/creator';
import { ROUTES } from '@/lib/routes';

export interface SaveResult {
  ok: boolean;
  message: string;
}

async function currentCreatorId(): Promise<string | null> {
  const supabase = createClient();
  const { data } = await supabase.from('creators').select('id').maybeSingle();
  return data?.id ?? null;
}

export async function saveProfile(input: CreatorProfile): Promise<SaveResult> {
  const parsed = creatorProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const profile = parsed.data;
  const supabase = createClient();
  const creatorId = await currentCreatorId();
  if (!creatorId) return { ok: false, message: 'Log in first.' };

  const { error } = await supabase
    .from('creators')
    .update({
      bio: profile.bio,
      availability: profile.availability,
      shoot_capacity: profile.availability === 'Not available' ? null : profile.shootCapacity,
      category_id: profile.categoryId,
      content_styles: profile.contentStyles,
      languages: profile.languages,
    })
    .eq('id', creatorId);

  if (error) return { ok: false, message: 'Could not save. Try again.' };

  // Social profiles and sample links are small, fully-owned sets. Replacing
  // them wholesale is simpler than diffing, and RLS scopes the delete.
  await supabase.from('creator_social_profiles').delete().eq('creator_id', creatorId);
  const { error: socialError } = await supabase.from('creator_social_profiles').insert(
    profile.socialProfiles.map((p) => ({
      creator_id: creatorId,
      platform: p.platform,
      handle: p.handle,
      follower_count: p.followerCount,
      is_primary: p.platform === 'instagram',
    }))
  );
  if (socialError) return { ok: false, message: 'Could not save social profiles.' };

  await supabase.from('creator_sample_links').delete().eq('creator_id', creatorId);
  if (profile.sampleLinks.length > 0) {
    const { error: linkError } = await supabase
      .from('creator_sample_links')
      .insert(profile.sampleLinks.map((url) => ({ creator_id: creatorId, url })));
    if (linkError) return { ok: false, message: 'Could not save sample links.' };
  }

  revalidatePath(ROUTES.creator.profile);
  return { ok: true, message: 'Saved.' };
}
