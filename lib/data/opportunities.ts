import { getAuthUserId } from '@/lib/auth/current';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCreatorPayByBrief } from '@/lib/data/pricing';
import { todayIST } from '@/lib/dates';
import { creatorView } from '@/lib/domain/money';
import { briefWork, type Work } from '@/lib/pieces';
import type { BriefApplicationStatus, ContentFormat, SocialPlatform } from '@/lib/types';

/** No brand price here (`estimated_pay`, `max_budget`): creators see BCN's
 *  creator pay instead, from `brief_pricing` (migration 0041). */
const OPPORTUNITY_COLUMNS = 'id, title, message, brand_id, deliverables, content_format, deadline, required_platform, videos_needed, product_needed, product_details, product_return';

interface OpportunityRow {
  id: string;
  title: string;
  message: string;
  brand_id: string;
  deliverables: string | null;
  content_format: ContentFormat[] | null;
  deadline: string | null;
  required_platform: SocialPlatform[] | null;
  videos_needed: number | null;
  product_needed: boolean;
  product_details: string | null;
  product_return: boolean;
}

/**
 * Briefs admin has marked open for applications and approved (migrations
 * 0025/0026/0029), minus whichever ones this creator has already applied
 * to or is already shortlisted on, those live under Projects, not
 * Opportunities. Runs under the creator's own session; the "creator reads
 * open briefs" RLS policy (now requiring both open_for_applications and
 * review_status='approved') is what actually scopes the `briefs` read:
 * this file never has to re-check either flag itself.
 */
export interface OpportunityView {
  briefId: string;
  title: string;
  message: string;
  brandName: string;
  deliverables: string | null;
  /** What BCN pays for all of this creator's work on the brief, in rupees. Never the brand's price. */
  budget: number | null;
  /** What they make for it. */
  work: Work;
  product: { details: string | null; returnAfter: boolean } | null;
  contentFormat: ContentFormat[] | null;
  deadline: string | null;
  requiredPlatform: SocialPlatform[] | null;
  applicationStatus: BriefApplicationStatus | null;
  /** Migration 0057: may the creator suggest a different fee? */
  negotiable?: boolean;
  /** Migration 0058: the fee they suggested when applying, if any. */
  suggestedFee?: number | null;
  /** The three money lines and the total (migration 0066), when BCN has set them. The maximum is never here. */
  breakdown?: { content: number; adRights: number; adRightsMonths: number | null; posting: number; total: number } | null;
}

/** What creators may see of a brief's money. Read with the service role from brief_money only; brief_limits is never touched here. */
async function breakdownsByBrief(briefIds: string[]): Promise<Map<string, NonNullable<OpportunityView['breakdown']>>> {
  const out = new Map<string, NonNullable<OpportunityView['breakdown']>>();
  if (!briefIds.length) return out;
  const { data, error } = await createAdminClient().from('brief_money').select('brief_id, videos, content_fee_per_video, ad_rights_months, ad_rights_fee, posting_fee').in('brief_id', briefIds);
  if (error) return out; // before migration 0066 there is no such table
  for (const r of data ?? []) {
    out.set(r.brief_id, creatorView({ videos: r.videos, contentFeePerVideo: r.content_fee_per_video, adRightsMonths: r.ad_rights_months as 1 | 3 | 6 | 12 | null, adRightsFee: r.ad_rights_fee, postingFee: r.posting_fee }));
  }
  return out;
}

/** Statics per creator by brief. Read with the service role and every column, so it is simply empty before migration 0062. */
async function staticsByBrief(briefIds: string[]): Promise<Map<string, number | null>> {
  const { data } = await createAdminClient().from('briefs').select('*').in('id', briefIds);
  return new Map((data ?? []).map((b) => [b.id, b.statics_needed ?? null]));
}

function brandNamesFor(briefs: OpportunityRow[]) {
  const admin = createAdminClient();
  const brandIds = Array.from(new Set(briefs.map((b) => b.brand_id)));
  return admin
    .from('brands')
    .select('id, name')
    .in('id', brandIds)
    .then(({ data, error }) => {
      if (error) throw error;
      return new Map((data as { id: string; name: string }[]).map((b) => [b.id, b.name]));
    });
}

/**
 * Briefs this creator already has a deal on (an offer waiting, a counter, or
 * agreed). They are not "open" to them any more: the offer is answered under
 * Offers, and agreed work lives in My work. Service role, filtered to the
 * creator resolved from the session.
 */
export async function getBriefsWithDeal(creatorId: string, briefIds?: string[]): Promise<Set<string>> {
  let query = createAdminClient().from('brief_creator_tracking').select('brief_id').eq('creator_id', creatorId).in('offer_state', ['offered', 'countered', 'accepted']);
  if (briefIds) query = query.in('brief_id', briefIds);
  const { data } = await query;
  return new Set((data ?? []).map((d) => d.brief_id));
}

/**
 * Of these briefs, the ones whose campaign is live. A paused, finished or
 * cancelled campaign is not work a creator can apply to, even if its brief was
 * left open. Service role: a creator can't read campaigns.
 */
export async function getBriefsOnLiveCampaigns(briefIds: string[]): Promise<Set<string>> {
  if (briefIds.length === 0) return new Set();
  const admin = createAdminClient();
  const { data: briefs } = await admin.from('briefs').select('id, campaign_id').in('id', briefIds);
  const campaignIds = [...new Set((briefs ?? []).map((b) => b.campaign_id).filter(Boolean))];
  const { data: live } = campaignIds.length ? await admin.from('campaigns').select('id').in('id', campaignIds).eq('status', 'live') : { data: [] as { id: string }[] };
  const liveIds = new Set((live ?? []).map((c) => c.id));
  return new Set((briefs ?? []).filter((b) => liveIds.has(b.campaign_id)).map((b) => b.id));
}

export async function getOpportunities(): Promise<OpportunityView[]> {
  const supabase = createClient();

  const userId = await getAuthUserId();
  if (!userId) return [];

  const { data: allOpen, error } = await supabase
    .from('briefs')
    .select(OPPORTUNITY_COLUMNS)
    .eq('open_for_applications', true)
    // Work that can still be delivered.
    .or(`deadline.is.null,deadline.gte.${todayIST()}`)
    .order('created_at', { ascending: false });
  if (error) throw error;
  if (allOpen.length === 0) return [];
  const { data: me } = await supabase.from('creators').select('id').eq('auth_user_id', userId).maybeSingle();
  const hasDeal = me ? await getBriefsWithDeal(me.id, allOpen.map((b) => b.id)) : new Set<string>();
  const live = await getBriefsOnLiveCampaigns(allOpen.map((b) => b.id));
  const openBriefs = allOpen.filter((b) => !hasDeal.has(b.id) && live.has(b.id));
  if (openBriefs.length === 0) return [];

  const { data: myApplications, error: appError } = await supabase
    .from('brief_applications')
    .select('brief_id, status')
    .in(
      'brief_id',
      openBriefs.map((b) => b.id)
    );
  if (appError) throw appError;

  const statusByBrief = new Map(myApplications.map((a) => [a.brief_id, a.status]));
  const [brandNameById, payByBrief] = await Promise.all([
    brandNamesFor(openBriefs as OpportunityRow[]),
    getCreatorPayByBrief(
      supabase,
      openBriefs.map((b) => b.id)
    ),
  ]);

  const [{ data: negotiable }, statics] = await Promise.all([
    createAdminClient().from('brief_pricing').select('brief_id, negotiable').in('brief_id', openBriefs.map((b) => b.id)),
    staticsByBrief(openBriefs.map((b) => b.id)),
  ]);
  const fixed = new Set((negotiable ?? []).filter((p) => p.negotiable === false).map((p) => p.brief_id));
  const breakdowns = await breakdownsByBrief(openBriefs.map((b) => b.id));

  return (openBriefs as OpportunityRow[]).map((b) => ({
    breakdown: breakdowns.get(b.id) ?? null,
    briefId: b.id,
    title: b.title,
    message: b.message,
    brandName: brandNameById.get(b.brand_id) ?? '',
    deliverables: b.deliverables,
    budget: payByBrief.get(b.id) ?? null,
    work: briefWork({ videos_needed: b.videos_needed, statics_needed: statics.get(b.id) ?? null }),
    product: b.product_needed ? { details: b.product_details, returnAfter: b.product_return } : null,
    contentFormat: b.content_format,
    deadline: b.deadline,
    requiredPlatform: b.required_platform,
    applicationStatus: statusByBrief.get(b.id) ?? null,
    negotiable: !fixed.has(b.id),
  }));
}

/**
 * A single opportunity's full detail, for the "View details / Apply"
 * sub-page. Same RLS scoping as the list above, a creator hitting this
 * URL directly for a brief that isn't open+approved (or isn't theirs to
 * see at all) gets nothing back, not a permission error, which the page
 * turns into a 404 rather than leaking that the brief exists.
 */
export async function getOpportunityDetail(briefId: string): Promise<OpportunityView | null> {
  const supabase = createClient();

  const userId = await getAuthUserId();
  if (!userId) return null;

  const { data: brief, error } = await supabase
    .from('briefs')
    .select(OPPORTUNITY_COLUMNS)
    .eq('id', briefId)
    .maybeSingle();
  if (error) throw error;
  if (!brief) return null;
  if (!(await getBriefsOnLiveCampaigns([briefId])).has(briefId)) return null;

  const [{ data: application }, brandNameById, payByBrief, { data: pricing }, statics] = await Promise.all([
    supabase.from('brief_applications').select('status').eq('brief_id', briefId).maybeSingle(),
    brandNamesFor([brief as OpportunityRow]),
    getCreatorPayByBrief(supabase, [briefId]),
    // Read with the service role: it's BCN's own flag, and before migration 0057 the column isn't there.
    createAdminClient().from('brief_pricing').select('negotiable').eq('brief_id', briefId).maybeSingle(),
    staticsByBrief([briefId]),
  ]);

  const b = brief as OpportunityRow;
  const breakdown = (await breakdownsByBrief([b.id])).get(b.id) ?? null;
  return {
    breakdown,
    briefId: b.id,
    title: b.title,
    message: b.message,
    brandName: brandNameById.get(b.brand_id) ?? '',
    deliverables: b.deliverables,
    budget: payByBrief.get(b.id) ?? null,
    work: briefWork({ videos_needed: b.videos_needed, statics_needed: statics.get(b.id) ?? null }),
    product: b.product_needed ? { details: b.product_details, returnAfter: b.product_return } : null,
    contentFormat: b.content_format,
    deadline: b.deadline,
    requiredPlatform: b.required_platform,
    applicationStatus: application?.status ?? null,
    negotiable: (pricing as { negotiable?: boolean } | null)?.negotiable ?? true,
  };
}
