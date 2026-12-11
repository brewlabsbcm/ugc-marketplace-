import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { videoStillCounts } from '@/lib/domain/journey';
import { groupVideos, type BrandVideos, type VideoRow } from '@/lib/videoGroups';
import type { Deliverable, VideoComment } from '@/lib/types';

/**
 * Final videos (approved by BCN), for the consolidated lists: brand, then
 * campaign, then brief, then the link. Always scoped on the server: a brand
 * by its own id, a creator by their own id (both resolved from the session
 * by the caller, never taken from the browser), BCN by nothing or a filter.
 * Uses the service role, because the tables involved aren't readable by a
 * brand or creator login in full.
 */
export async function getFinalVideos(scope: { brandId?: string; creatorId?: string; campaignId?: string; q?: string; campaignIds?: string[] | null } = {}): Promise<BrandVideos[]> {
  const admin = createAdminClient();

  // Which briefs are in scope first, so the video query stays small.
  let briefQuery = admin.from('briefs').select('id, title, brand_id, campaign_id');
  if (scope.brandId) briefQuery = briefQuery.eq('brand_id', scope.brandId);
  if (scope.campaignId) briefQuery = briefQuery.eq('campaign_id', scope.campaignId);
  const { data: all, error: briefError } = await briefQuery.limit(5000);
  const briefs = scope.campaignIds ? (all ?? []).filter((b) => b.campaign_id && scope.campaignIds!.includes(b.campaign_id)) : all;
  if (briefError || !briefs?.length) return [];

  let videoQuery = admin
    .from('deliverables')
    .select('id, brief_id, creator_id, content, slot, admin_decided_at, brand_decided_at, submitted_at')
    .eq('type', 'video')
    .eq('status', 'approved')
    .in('brief_id', briefs.map((b) => b.id))
    .order('admin_decided_at', { ascending: false })
    .limit(2000);
  if (scope.creatorId) videoQuery = videoQuery.eq('creator_id', scope.creatorId);
  const { data: videos } = await videoQuery;
  if (!videos?.length) return [];

  const briefById = new Map(briefs.map((b) => [b.id, b]));
  const campaignIds = [...new Set(briefs.map((b) => b.campaign_id).filter(Boolean))] as string[];
  const [{ data: campaigns }, { data: brands }, { data: creators }] = await Promise.all([
    campaignIds.length ? admin.from('campaigns').select('id, name').in('id', campaignIds) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    admin.from('brands').select('id, name').in('id', [...new Set(briefs.map((b) => b.brand_id))]),
    admin.from('creators').select('id, full_name').in('id', [...new Set(videos.map((v) => v.creator_id))]),
  ]);
  const campaignName = new Map((campaigns ?? []).map((c) => [c.id, c.name]));
  const brandName = new Map((brands ?? []).map((b) => [b.id, b.name]));
  const creatorName = new Map((creators ?? []).map((c) => [c.id, c.full_name]));

  const needle = scope.q?.trim().toLowerCase();
  const rows: VideoRow[] = [];
  for (const v of videos) {
    const b = briefById.get(v.brief_id);
    if (!b) continue;
    const row: VideoRow = {
      id: v.id,
      briefId: b.id,
      briefTitle: b.title,
      // A brief always has a campaign since migration 0057; the title stands in for one that somehow has none.
      campaignId: b.campaign_id ?? b.id,
      campaignName: (b.campaign_id && campaignName.get(b.campaign_id)) || b.title,
      brandId: b.brand_id,
      brandName: brandName.get(b.brand_id) ?? 'Brand',
      creatorName: creatorName.get(v.creator_id) ?? 'Creator',
      link: v.content,
      slot: v.slot ?? 1,
      approvedAt: v.brand_decided_at ?? v.admin_decided_at ?? v.submitted_at,
    };
    if (needle && !`${row.brandName} ${row.campaignName} ${row.briefTitle} ${row.creatorName}`.toLowerCase().includes(needle)) continue;
    rows.push(row);
  }
  return groupVideos(rows);
}

/* ---------------------------------------------------------------------------
   A brief's videos for the brand: every submission, as soon as it's sent,
   with the comments on it. BCN's approval is the only gate; the brand sees
   where each one stands and can comment.
   --------------------------------------------------------------------------- */

export type BrandVideoStatus = 'with_bcn' | 'changes' | 'approved';

export interface BrandVideoView {
  id: string;
  creatorId: string;
  creatorName: string;
  slot: number;
  link: string;
  status: BrandVideoStatus;
  submittedAt: string;
  decidedAt: string | null;
  comments: VideoComment[];
}

export function brandVideoStatus(status: Deliverable['status']): BrandVideoStatus {
  return status === 'approved' ? 'approved' : status === 'rejected' ? 'changes' : 'with_bcn';
}

/** `brandId` must come from the brand's own session; it limits the brief to that brand. */
export async function getBrandBriefVideos(brandId: string, briefId: string): Promise<BrandVideoView[]> {
  const admin = createAdminClient();
  const { data: brief } = await admin.from('briefs').select('id, campaign_id').eq('id', briefId).eq('brand_id', brandId).maybeSingle();
  if (!brief) return [];
  const [{ data: sent }, { data: droppedRows }] = await Promise.all([
    admin
      .from('deliverables')
      .select('id, creator_id, content, slot, status, submitted_at, admin_decided_at')
      .eq('brief_id', briefId)
      .eq('type', 'video')
      .order('submitted_at', { ascending: false }),
    brief.campaign_id
      ? admin.from('campaign_creators').select('creator_id').eq('campaign_id', brief.campaign_id).not('dropped_at', 'is', null)
      : Promise.resolve({ data: [] as { creator_id: string }[] }),
  ]);
  const dropped = new Set((droppedRows ?? []).map((d) => d.creator_id));
  const videos = (sent ?? []).filter((v) => videoStillCounts(v.status, dropped.has(v.creator_id)));
  if (!videos.length) return [];

  const [{ data: creators }, commentsResult] = await Promise.all([
    admin.from('creators').select('id, full_name').in('id', [...new Set(videos.map((v) => v.creator_id))]),
    admin.from('video_comments').select('*').in('deliverable_id', videos.map((v) => v.id)).order('created_at'),
  ]);
  const names = new Map((creators ?? []).map((c) => [c.id, c.full_name]));
  // Before migration 0059 the table isn't there: no comments yet, not an error.
  const comments = commentsResult.error ? [] : (commentsResult.data ?? []);

  return videos.map((v) => ({
    id: v.id,
    creatorId: v.creator_id,
    creatorName: names.get(v.creator_id) ?? 'Creator',
    slot: v.slot ?? 1,
    link: v.content,
    status: brandVideoStatus(v.status),
    submittedAt: v.submitted_at,
    decidedAt: v.admin_decided_at,
    comments: comments.filter((c) => c.deliverable_id === v.id),
  }));
}
