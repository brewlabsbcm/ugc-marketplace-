import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { getCategoryTagsByCreator, type CreatorCategoryTag } from '@/lib/data/admin';
import type { Brand, Brief, BriefDecision, SocialPlatform } from '@/lib/types';
import type { Database } from '@/lib/database.types';

/**
 * Briefs, scoped to a brand. Admin-side reads use the service role, gated
 * by the admin session cookie. The brand's own dashboard read uses the
 * RLS-bound client — RLS on briefs/brief_creators (migration 0008) is the
 * actual boundary there, same as it already is for creators.
 */

export interface BriefRow extends Brief {
  shortlist_count: number;
}

export async function getBriefsForBrand(brandId: string): Promise<BriefRow[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('briefs')
    .select('*, brief_creators(count)')
    .eq('brand_id', brandId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data.map((row) => {
    const { brief_creators, ...brief } = row as typeof row & { brief_creators: { count: number }[] };
    return { ...brief, shortlist_count: brief_creators[0]?.count ?? 0 };
  });
}

export interface ShortlistEntry {
  creatorId: string;
  fullName: string;
  categories: CreatorCategoryTag[];
  instagramHandle: string | null;
  sampleLinks: string[];
  contentStyles: string[];
  languages: string[];
  rateBand: string;
  decision: BriefDecision;
  decidedAt: string | null;
}

/** Only the safe fields, at the query itself — never phone/email/city, for
 *  either the admin or the brand's own read of a shortlist. */
async function getInstagramHandlesByCreator(
  supabase: SupabaseClient<Database>,
  creatorIds: string[]
): Promise<Map<string, string>> {
  const { data, error } = await supabase
    .from('creator_social_profiles')
    .select('creator_id, platform, handle')
    .in('creator_id', creatorIds);
  if (error) throw error;

  const byCreator = new Map<string, string>();
  for (const row of data as { creator_id: string; platform: SocialPlatform; handle: string }[]) {
    if (row.platform === 'instagram') byCreator.set(row.creator_id, row.handle);
  }
  return byCreator;
}

/** A creator's portfolio — the fallback when there's no Instagram to show,
 *  and useful alongside it either way. */
async function getSampleLinksByCreator(
  supabase: SupabaseClient<Database>,
  creatorIds: string[]
): Promise<Map<string, string[]>> {
  const { data, error } = await supabase.from('creator_sample_links').select('creator_id, url').in('creator_id', creatorIds);
  if (error) throw error;

  const byCreator = new Map<string, string[]>();
  for (const row of data as { creator_id: string; url: string }[]) {
    const list = byCreator.get(row.creator_id) ?? [];
    list.push(row.url);
    byCreator.set(row.creator_id, list);
  }
  return byCreator;
}

/**
 * `authClient` (RLS-bound for a brand, admin for the admin surface) is what
 * decides which brief_creators rows the caller is allowed to see at all —
 * that's the real authorization boundary. Once that query returns a set of
 * creator_ids, fetching their display details always goes through the
 * service-role client: creators/creator_categories/creator_social_profiles
 * have no RLS policy granting a brand read access at all (only a creator
 * can read their own row), so running the enrichment queries through a
 * brand's own session silently returns nothing — not an error, just a
 * blank name. Escalating only this part is safe because the creator_ids
 * being looked up already passed the RLS-scoped authorization query above.
 */
async function getShortlist(authClient: SupabaseClient<Database>, briefId: string): Promise<ShortlistEntry[]> {
  const { data: links, error: linksError } = await authClient
    .from('brief_creators')
    .select('creator_id, decision, decided_at')
    .eq('brief_id', briefId);
  if (linksError) throw linksError;
  if (links.length === 0) return [];

  const creatorIds = links.map((l) => l.creator_id);
  const admin = createAdminClient();

  const [{ data: creators, error: creatorsError }, categoriesByCreator, instagramByCreator, sampleLinksByCreator] =
    await Promise.all([
      admin.from('creators').select('id, full_name, content_styles, languages, rate_band').in('id', creatorIds),
      getCategoryTagsByCreator(admin, creatorIds),
      getInstagramHandlesByCreator(admin, creatorIds),
      getSampleLinksByCreator(admin, creatorIds),
    ]);
  if (creatorsError) throw creatorsError;

  const detailsById = new Map(
    (
      creators as { id: string; full_name: string; content_styles: string[]; languages: string[]; rate_band: string }[]
    ).map((c) => [c.id, c])
  );

  return links.map((l) => {
    const details = detailsById.get(l.creator_id);
    return {
      creatorId: l.creator_id,
      fullName: details?.full_name ?? '',
      categories: categoriesByCreator.get(l.creator_id) ?? [],
      instagramHandle: instagramByCreator.get(l.creator_id) ?? null,
      sampleLinks: sampleLinksByCreator.get(l.creator_id) ?? [],
      contentStyles: details?.content_styles ?? [],
      languages: details?.languages ?? [],
      rateBand: details?.rate_band ?? '',
      decision: l.decision,
      decidedAt: l.decided_at,
    };
  });
}

export async function getBrief(
  briefId: string
): Promise<{ brief: Brief; brand: Brand; shortlist: ShortlistEntry[] } | null> {
  const supabase = createAdminClient();

  const { data: brief, error } = await supabase.from('briefs').select('*').eq('id', briefId).maybeSingle();
  if (error) throw error;
  if (!brief) return null;

  const { data: brand, error: brandError } = await supabase
    .from('brands')
    .select('*')
    .eq('id', brief.brand_id)
    .maybeSingle();
  if (brandError) throw brandError;
  if (!brand) return null;

  return { brief, brand, shortlist: await getShortlist(supabase, briefId) };
}

export interface BrandDashboardBrief {
  brief: Brief;
  shortlist: ShortlistEntry[];
}

/** The brand's own view: every brief they have, each with its shortlist. */
export async function getBrandDashboard(): Promise<{ brand: Brand; briefs: BrandDashboardBrief[] } | null> {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: brand, error } = await supabase.from('brands').select('*').eq('auth_user_id', user.id).maybeSingle();
  if (error) throw error;
  if (!brand) return null;

  const { data: briefRows, error: briefsError } = await supabase
    .from('briefs')
    .select('*')
    .eq('brand_id', brand.id)
    .order('created_at', { ascending: false });
  if (briefsError) throw briefsError;

  const briefs = await Promise.all(
    briefRows.map(async (brief) => ({ brief, shortlist: await getShortlist(supabase, brief.id) }))
  );

  return { brand, briefs };
}
