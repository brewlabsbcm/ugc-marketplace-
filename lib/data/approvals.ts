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
 * RLS (migration 0035) scopes `brief_approvals` to the brand's own briefs:
 * that's the real boundary. `creators.full_name` has no brand-read RLS
 * policy at all (same reasoning as getShortlist's enrichment queries in
 * lib/data/brief.ts), so once the RLS-scoped query above has already
 * decided which rows this brand may see, looking up display names for
 * exactly those creator_ids via the service role is safe, it's not how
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

export interface BrandScriptView {
  id: string;
  briefId: string;
  briefTitle: string;
  creatorName: string;
  /** The script, as a link or text. */
  content: string;
  slot: number;
  status: 'pending' | 'approved' | 'changes_requested';
  note: string | null;
  sentAt: string;
  decidedAt: string | null;
}

/**
 * Scripts BCN put in front of this brand (briefs with the script switch on):
 * waiting ones, and the ones it has answered. `brandId` is from the brand's
 * own session. No money anywhere on it.
 */
export const getBrandScripts = cache(async (brandId: string): Promise<BrandScriptView[]> => {
  const admin = createAdminClient();
  const { data: briefs, error: briefsError } = await admin.from('briefs').select('id, title').eq('brand_id', brandId);
  if (briefsError) throw briefsError;
  if (!briefs.length) return [];
  const { data, error } = await admin.from('deliverables').select('*').eq('type', 'script').in('brief_id', briefs.map((b) => b.id)).order('admin_decided_at', { ascending: false });
  if (error) throw error;
  const rows = data.filter((d) => d.status === 'pending_brand' || d.brand_decided_at);
  if (!rows.length) return [];
  const { data: creators } = await admin.from('creators').select('id, full_name').in('id', [...new Set(rows.map((r) => r.creator_id))]);
  return rows.map((r) => ({
    id: r.id,
    briefId: r.brief_id,
    briefTitle: briefs.find((b) => b.id === r.brief_id)?.title ?? '',
    creatorName: creators?.find((c) => c.id === r.creator_id)?.full_name ?? 'A creator',
    content: r.content,
    slot: r.slot ?? 1,
    status: r.status === 'pending_brand' ? 'pending' : r.status === 'rejected' ? 'changes_requested' : 'approved',
    note: r.feedback,
    sentAt: r.admin_decided_at ?? r.submitted_at,
    decidedAt: r.brand_decided_at,
  }));
});
