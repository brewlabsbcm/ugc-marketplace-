import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCategoryTagsByCreator } from '@/lib/data/admin';
import { getInstagramByCreator } from '@/lib/data/instagram';
import type { ShortlistEntry } from '@/lib/journeyStage';

/**
 * What a brand may see of a creator: where they're from, what they make,
 * their Instagram (the numbers read from Instagram when verified) and their
 * sample work. Never email, phone, address, rates or anything about money.
 */
export type BrandCreatorProfile = Pick<
  ShortlistEntry,
  'creatorId' | 'fullName' | 'categories' | 'instagramHandle' | 'instagramFollowers' | 'verifiedInstagram' | 'city' | 'sampleLinks' | 'languages'
>;

/**
 * Profiles for creators BCN has put in front of this brand: sent for its
 * approval, or working on one of its briefs. `brandId` comes from the
 * brand's own session; a creator with no link to one of its briefs is left
 * out, so this can't be used to browse the roster.
 */
export async function getBrandCreatorProfiles(brandId: string, creatorIds: string[]): Promise<Record<string, BrandCreatorProfile>> {
  const ids = [...new Set(creatorIds)];
  if (!ids.length) return {};
  const admin = createAdminClient();

  const { data: briefs } = await admin.from('briefs').select('id').eq('brand_id', brandId);
  const briefIds = (briefs ?? []).map((b) => b.id);
  if (!briefIds.length) return {};

  const [{ data: reviewed }, { data: working }] = await Promise.all([
    admin.from('brief_approvals').select('creator_id').in('brief_id', briefIds).in('creator_id', ids),
    admin.from('brief_creators').select('creator_id').in('brief_id', briefIds).in('creator_id', ids).eq('decision', 'accepted'),
  ]);
  const allowed = [...new Set([...(reviewed ?? []), ...(working ?? [])].map((r) => r.creator_id))];
  if (!allowed.length) return {};

  const [{ data: creators }, categories, { data: social }, { data: samples }, verified] = await Promise.all([
    admin.from('creators').select('id, full_name, city, languages').in('id', allowed),
    getCategoryTagsByCreator(admin, allowed),
    admin.from('creator_social_profiles').select('creator_id, handle, follower_count').eq('platform', 'instagram').in('creator_id', allowed),
    admin.from('creator_sample_links').select('creator_id, url').in('creator_id', allowed),
    getInstagramByCreator(allowed),
  ]);

  const out: Record<string, BrandCreatorProfile> = {};
  for (const c of creators ?? []) {
    const ig = (social ?? []).find((s) => s.creator_id === c.id);
    out[c.id] = {
      creatorId: c.id,
      fullName: c.full_name,
      city: c.city ?? '',
      languages: c.languages ?? [],
      categories: categories.get(c.id) ?? [],
      instagramHandle: ig?.handle ?? null,
      instagramFollowers: ig?.follower_count ?? null,
      verifiedInstagram: verified.get(c.id) ?? null,
      sampleLinks: (samples ?? []).filter((s) => s.creator_id === c.id).map((s) => s.url),
    };
  }
  return out;
}
