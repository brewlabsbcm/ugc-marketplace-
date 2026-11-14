import { createAdminClient } from '@/lib/supabase/admin';
import type { Brand } from '@/lib/types';

/** Admin-side brand account reads. Service role, gated by the admin
 *  session cookie at the call site — same pattern as lib/data/admin.ts. */

export interface BrandRow extends Brand {
  brief_count: number;
  pending_count: number;
  /** Deliverables awaiting admin review (`pending_admin`) on this brand's
   *  briefs — separate from `pending_count`, which is shortlist decisions. */
  awaiting_review_count: number;
  last_sign_in_at: string | null;
}

export async function getBrands(): Promise<BrandRow[]> {
  const supabase = createAdminClient();

  const [{ data: brands, error }, { data: briefs, error: briefsError }] = await Promise.all([
    supabase.from('brands').select('*').order('created_at', { ascending: false }),
    supabase.from('briefs').select('id, brand_id'),
  ]);
  if (error) throw error;
  if (briefsError) throw briefsError;

  const briefIds = briefs.map((b) => b.id);
  const [{ data: briefCreators, error: bcError }, { data: pendingDeliverables, error: pdError }] = await Promise.all([
    briefIds.length > 0
      ? supabase.from('brief_creators').select('brief_id, decision').in('brief_id', briefIds)
      : Promise.resolve({ data: [] as { brief_id: string; decision: string }[], error: null }),
    briefIds.length > 0
      ? supabase.from('deliverables').select('brief_id').eq('status', 'pending_admin').in('brief_id', briefIds)
      : Promise.resolve({ data: [] as { brief_id: string }[], error: null }),
  ]);
  if (bcError) throw bcError;
  if (pdError) throw pdError;

  const brandIdByBrief = new Map(briefs.map((b) => [b.id, b.brand_id]));

  const briefCountByBrand = new Map<string, number>();
  for (const b of briefs) briefCountByBrand.set(b.brand_id, (briefCountByBrand.get(b.brand_id) ?? 0) + 1);

  const pendingCountByBrand = new Map<string, number>();
  for (const bc of briefCreators) {
    if (bc.decision !== 'pending') continue;
    const brandId = brandIdByBrief.get(bc.brief_id);
    if (!brandId) continue;
    pendingCountByBrand.set(brandId, (pendingCountByBrand.get(brandId) ?? 0) + 1);
  }

  const awaitingReviewByBrand = new Map<string, number>();
  for (const d of pendingDeliverables) {
    const brandId = brandIdByBrief.get(d.brief_id);
    if (!brandId) continue;
    awaitingReviewByBrand.set(brandId, (awaitingReviewByBrand.get(brandId) ?? 0) + 1);
  }

  // Last sign-in comes from Supabase Auth: one listing, not a call per brand.
  const lastSignInByUser = new Map<string, string | null>();
  if (brands.some((b) => b.auth_user_id)) {
    for (let page = 1; page <= 20; page++) {
      const { data, error: listError } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
      if (listError || !data) break;
      for (const u of data.users) lastSignInByUser.set(u.id, u.last_sign_in_at ?? null);
      if (data.users.length < 1000) break;
    }
  }
  const lastSignInByBrand = new Map(brands.map((b) => [b.id, b.auth_user_id ? lastSignInByUser.get(b.auth_user_id) ?? null : null]));

  return brands.map((brand) => ({
    ...brand,
    brief_count: briefCountByBrand.get(brand.id) ?? 0,
    pending_count: pendingCountByBrand.get(brand.id) ?? 0,
    awaiting_review_count: awaitingReviewByBrand.get(brand.id) ?? 0,
    last_sign_in_at: lastSignInByBrand.get(brand.id) ?? null,
  }));
}

export async function getBrandById(id: string): Promise<Brand | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.from('brands').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}
