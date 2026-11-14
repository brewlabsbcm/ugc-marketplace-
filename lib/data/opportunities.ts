import { getAuthUserId } from '@/lib/auth/current';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCreatorPayByBrief } from '@/lib/data/pricing';
import type { BriefApplicationStatus, ContentFormat, SocialPlatform } from '@/lib/types';

/** No brand price here (`estimated_pay`, `max_budget`): creators see BCN's
 *  creator pay instead, from `brief_pricing` (migration 0041). */
const OPPORTUNITY_COLUMNS = 'id, title, message, brand_id, deliverables, content_format, deadline, required_platform';

interface OpportunityRow {
  id: string;
  title: string;
  message: string;
  brand_id: string;
  deliverables: string | null;
  content_format: ContentFormat[] | null;
  deadline: string | null;
  required_platform: SocialPlatform[] | null;
}

/**
 * Briefs admin has marked open for applications and approved (migrations
 * 0025/0026/0029) — minus whichever ones this creator has already applied
 * to or is already shortlisted on, those live under Projects, not
 * Opportunities. Runs under the creator's own session; the "creator reads
 * open briefs" RLS policy (now requiring both open_for_applications and
 * review_status='approved') is what actually scopes the `briefs` read —
 * this file never has to re-check either flag itself.
 */
export interface OpportunityView {
  briefId: string;
  title: string;
  message: string;
  brandName: string;
  deliverables: string | null;
  /** BCN's pay per creator, in rupees. Never the brand's price. */
  creatorPay: number | null;
  contentFormat: ContentFormat[] | null;
  deadline: string | null;
  requiredPlatform: SocialPlatform[] | null;
  applicationStatus: BriefApplicationStatus | null;
  /** Migration 0057: may the creator suggest a different fee? */
  negotiable?: boolean;
  /** Migration 0058: the fee they suggested when applying, if any. */
  suggestedFee?: number | null;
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

export async function getOpportunities(): Promise<OpportunityView[]> {
  const supabase = createClient();

  const userId = await getAuthUserId();
  if (!userId) return [];

  const { data: openBriefs, error } = await supabase
    .from('briefs')
    .select(OPPORTUNITY_COLUMNS)
    .eq('open_for_applications', true)
    .order('created_at', { ascending: false });
  if (error) throw error;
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

  return (openBriefs as OpportunityRow[]).map((b) => ({
    briefId: b.id,
    title: b.title,
    message: b.message,
    brandName: brandNameById.get(b.brand_id) ?? '',
    deliverables: b.deliverables,
    creatorPay: payByBrief.get(b.id) ?? null,
    contentFormat: b.content_format,
    deadline: b.deadline,
    requiredPlatform: b.required_platform,
    applicationStatus: statusByBrief.get(b.id) ?? null,
  }));
}

/**
 * A single opportunity's full detail, for the "View details / Apply"
 * sub-page. Same RLS scoping as the list above — a creator hitting this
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

  const [{ data: application }, brandNameById, payByBrief, { data: pricing }] = await Promise.all([
    supabase.from('brief_applications').select('status').eq('brief_id', briefId).maybeSingle(),
    brandNamesFor([brief as OpportunityRow]),
    getCreatorPayByBrief(supabase, [briefId]),
    // Read with the service role: it's BCN's own flag, and before migration 0057 the column isn't there.
    createAdminClient().from('brief_pricing').select('negotiable').eq('brief_id', briefId).maybeSingle(),
  ]);

  const b = brief as OpportunityRow;
  return {
    briefId: b.id,
    title: b.title,
    message: b.message,
    brandName: brandNameById.get(b.brand_id) ?? '',
    deliverables: b.deliverables,
    creatorPay: payByBrief.get(b.id) ?? null,
    contentFormat: b.content_format,
    deadline: b.deadline,
    requiredPlatform: b.required_platform,
    applicationStatus: application?.status ?? null,
    negotiable: (pricing as { negotiable?: boolean } | null)?.negotiable ?? true,
  };
}
