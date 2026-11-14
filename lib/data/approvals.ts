import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { BriefApprovalStatus } from '@/lib/types';

export interface BrandApprovalView {
  id: string;
  briefId: string;
  briefTitle: string;
  creatorId: string;
  creatorName: string;
  stageLabel: string;
  link: string | null;
  details: string | null;
  status: BriefApprovalStatus;
  brandNote: string | null;
  createdAt: string;
  respondedAt: string | null;
}

/**
 * RLS (migration 0035) scopes `brief_approvals` to the brand's own briefs —
 * that's the real boundary. `creators.full_name` has no brand-read RLS
 * policy at all (same reasoning as getShortlist's enrichment queries in
 * lib/data/brief.ts), so once the RLS-scoped query above has already
 * decided which rows this brand may see, looking up display names for
 * exactly those creator_ids via the service role is safe — it's not how
 * the brand got access, just how their names get filled in.
 */
export const getBrandApprovals = cache(async (): Promise<BrandApprovalView[]> => {
  const supabase = createClient();
  const { data: rows, error } = await supabase
    .from('brief_approvals')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  if (rows.length === 0) return [];

  const briefIds = [...new Set(rows.map((r) => r.brief_id))];
  const creatorIds = [...new Set(rows.map((r) => r.creator_id))];
  const admin = createAdminClient();
  const [{ data: briefs, error: briefsError }, { data: creators, error: creatorsError }] = await Promise.all([
    supabase.from('briefs').select('id, title').in('id', briefIds),
    admin.from('creators').select('id, full_name').in('id', creatorIds),
  ]);
  if (briefsError) throw briefsError;
  if (creatorsError) throw creatorsError;

  const titleByBriefId = new Map(briefs.map((b) => [b.id, b.title]));
  const nameByCreatorId = new Map(creators.map((c) => [c.id, c.full_name]));

  return rows.map((r) => ({
    id: r.id,
    briefId: r.brief_id,
    briefTitle: titleByBriefId.get(r.brief_id) ?? '',
    creatorId: r.creator_id,
    creatorName: nameByCreatorId.get(r.creator_id) ?? '',
    stageLabel: r.stage_label,
    link: r.link,
    details: r.details,
    status: r.status,
    brandNote: r.brand_note,
    createdAt: r.created_at,
    respondedAt: r.responded_at,
  }));
});
