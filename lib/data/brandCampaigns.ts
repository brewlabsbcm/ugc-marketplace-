import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { briefWork } from '@/lib/pieces';
import type { BriefReviewStatus, CampaignStatus } from '@/lib/types';

/**
 * A brand's own campaigns (migration 0057), as the brand sees them: each
 * campaign, its briefs and how far along they are. Never any money: no fees,
 * no budget, no brand fee (those are BCN-only). Reads use the service role,
 * always filtered to the brand id resolved from the brand's own session by
 * the caller (requireBrand). Never pass an id that came from the browser.
 */

export interface BrandCampaignBrief {
  id: string;
  title: string;
  reviewStatus: BriefReviewStatus;
  deadline: string | null;
  creators: number;
  videosWanted: number;
  videosApproved: number;
}

export interface BrandCampaign {
  id: string;
  name: string;
  status: CampaignStatus;
  dueOn: string | null;
  createdAt: string;
  briefs: BrandCampaignBrief[];
  creators: number;
  videosWanted: number;
  videosApproved: number;
  /** Every video is approved: the brand's work is done, whatever BCN still has to pay. */
  delivered: boolean;
}

/** How a campaign's status reads to a brand. */
export const BRAND_CAMPAIGN_LABEL: Record<CampaignStatus, string> = {
  draft: 'Draft',
  requested: 'With BCN',
  live: 'In progress',
  paused: 'Paused',
  completed: 'Done',
  cancelled: 'Cancelled',
};

export async function getBrandCampaigns(brandId: string): Promise<{ campaigns: BrandCampaign[]; missing: boolean }> {
  const admin = createAdminClient();
  const { data: campaigns, error } = await admin
    .from('campaigns')
    .select('id, name, status, due_on, created_at')
    .eq('brand_id', brandId)
    .order('created_at', { ascending: false });
  if (error) return { campaigns: [], missing: isMissingSchema(error) };
  if (!campaigns.length) return { campaigns: [], missing: false };

  const { data: briefs } = await admin
    .from('briefs')
    .select('*')
    .eq('brand_id', brandId)
    .in('campaign_id', campaigns.map((c) => c.id))
    .order('created_at', { ascending: true });
  const briefIds = (briefs ?? []).map((b) => b.id);
  const none = ['00000000-0000-0000-0000-000000000000'];
  const [{ data: deals }, { data: approved }] = await Promise.all([
    admin.from('brief_creator_tracking').select('*').in('brief_id', briefIds.length ? briefIds : none).eq('offer_state', 'accepted'),
    admin.from('deliverables').select('brief_id, creator_id').in('brief_id', briefIds.length ? briefIds : none).eq('type', 'video').eq('status', 'approved'),
  ]);

  // A creator BCN dropped is not one of the brand's creators any more.
  const { data: dropRows } = await admin.from('campaign_creators').select('campaign_id, creator_id').in('campaign_id', campaigns.map((c) => c.id)).not('dropped_at', 'is', null);
  const dropped = new Set((dropRows ?? []).map((d) => `${d.campaign_id}:${d.creator_id}`));
  const kept = (deals ?? []).filter((d) => !dropped.has(`${(briefs ?? []).find((b) => b.id === d.brief_id)?.campaign_id}:${d.creator_id}`));

  const briefView = (b: NonNullable<typeof briefs>[number]): BrandCampaignBrief => {
    const own = kept.filter((d) => d.brief_id === b.id);
    const done = campaigns.find((c) => c.id === b.campaign_id)?.status === 'completed';
    // Counts only: a brand never sees the fee on a deal.
    const placed = own.reduce((s, d) => s + (d.videos ?? 1) + (d.statics ?? 0), 0);
    const each = briefWork(b);
    const asked = (b.creators_needed ?? 0) * (each.videos + each.statics);
    return {
      id: b.id,
      title: b.title,
      reviewStatus: b.review_status,
      deadline: b.deadline,
      creators: new Set(own.map((d) => d.creator_id)).size,
      // Once closed, what was wanted is what the creators who stayed agreed to make.
      videosWanted: done ? placed : Math.max(b.videos_wanted ?? asked, placed),
      videosApproved: (approved ?? []).filter((a) => a.brief_id === b.id && own.some((d) => d.creator_id === a.creator_id)).length,
    };
  };

  return {
    missing: false,
    campaigns: campaigns
      // A campaign BCN has set up shows straight away, even before its first brief.
      .map((c) => {
        const own = (briefs ?? []).filter((b) => b.campaign_id === c.id).map(briefView);
        const creatorIds = new Set(kept.filter((d) => own.some((b) => b.id === d.brief_id)).map((d) => d.creator_id));
        return {
          id: c.id,
          name: c.name,
          status: c.status,
          dueOn: c.due_on,
          createdAt: c.created_at,
          briefs: own,
          creators: creatorIds.size,
          videosWanted: own.reduce((s, b) => s + b.videosWanted, 0),
          videosApproved: own.reduce((s, b) => s + Math.min(b.videosApproved, b.videosWanted || b.videosApproved), 0),
          delivered: (c.status === 'live' || c.status === 'completed') && own.length > 0 && own.every((b) => b.videosWanted > 0 && b.videosApproved >= b.videosWanted),
        };
      })
      .filter((c) => c.briefs.length > 0 || c.status !== 'draft'),
  };
}

export async function getBrandCampaign(brandId: string, campaignId: string): Promise<BrandCampaign | null> {
  const { campaigns } = await getBrandCampaigns(brandId);
  return campaigns.find((c) => c.id === campaignId) ?? null;
}
