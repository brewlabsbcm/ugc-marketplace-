import 'server-only';
import { dealWork } from '@/lib/pieces';
import type { Brief } from '@/lib/types';
import { readablePayout } from '@/lib/payoutCrypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCreatorForEdit, type CreatorRow } from '@/lib/data/admin';
import { getAgreedPayByBrief, getCreatorPayByBrief } from '@/lib/data/pricing';
import { getVideoDueDates, isMissingSchema } from '@/lib/data/schemaGuard';
import { deriveJourneyStage, groupDeliverables } from '@/lib/journeyStage';
import { parseWholeNumber } from '@/lib/schemas/brief';
import { creatorStats, type CreatorStats } from '@/lib/creatorStats';
import type { BriefApplicationStatus, BriefDecision, Deliverable, PayoutDetails, ShippingAddress } from '@/lib/types';

export interface CreatorCampaign {
  briefId: string;
  brandId: string;
  briefTitle: string;
  brandName: string;
  decision: BriefDecision;
  stage: string;
  videoDueDate: string | null;
  videoSubmittedAt: string | null;
  pay: number | null;
  completedAt: string | null;
  paymentCompletedAt: string | null;
}

export interface CreatorApplication {
  briefId: string;
  brandId: string;
  briefTitle: string;
  status: BriefApplicationStatus;
  appliedAt: string;
}

export interface CreatorEmail {
  id: string;
  subject: string;
  at: string;
  delivered: boolean;
}

export interface CreatorHistory {
  creator: CreatorRow;
  campaigns: CreatorCampaign[];
  applications: CreatorApplication[];
  emails: CreatorEmail[];
  stats: CreatorStats;
  /** Owners only (null for the internal team): read with the service role,
   *  never sent to a brand. */
  payout: PayoutDetails | null;
  address: ShippingAddress | null;
}

/**
 * One creator's record across BCN: every brief they've been on and where
 * it stands, every Find work application, the emails
 * sent to them, and their track record (on-time videos, earnings). Pay is
 * the rate recorded with them when it's a number, else the brief's
 * creator pay.
 */
export async function getCreatorHistory(
  creatorId: string,
  { includePayment }: { includePayment: boolean }
): Promise<CreatorHistory | null> {
  const creator = await getCreatorForEdit(creatorId);
  if (!creator) return null;
  const admin = createAdminClient();

  const [links, apps, videos] = await Promise.all([
    admin
      .from('brief_creators')
      .select(
        'brief_id, decision, commercial_rate, commercials_agreed_at, mou_sent_at, signed_mou_uploaded_at, mou_received_at, finalized_at, shipping_status, shipped_at, delivered_at, completed_at, payment_completed_at, created_at'
      )
      .eq('creator_id', creatorId)
      .order('created_at', { ascending: false }),
    admin
      .from('brief_applications')
      .select('id, brief_id, status, applied_at')
      .eq('creator_id', creatorId)
      .order('applied_at', { ascending: false }),
    admin.from('deliverables').select('*').eq('creator_id', creatorId),
  ]);
  if (links.error) throw links.error;
  if (apps.error) throw apps.error;
  if (videos.error) throw videos.error;

  const briefIds = Array.from(new Set([...links.data.map((l) => l.brief_id), ...apps.data.map((a) => a.brief_id)]));
  const [{ data: briefs }, payByBrief, agreedPay, dueDates, emailRows] = await Promise.all([
    briefIds.length
      ? admin.from('briefs').select('*').in('id', briefIds)
      : Promise.resolve({ data: [] as Brief[] }),
    getCreatorPayByBrief(admin, briefIds),
    getAgreedPayByBrief(admin, creatorId, briefIds),
    getVideoDueDates(admin, briefIds),
    creator.email
      ? admin
          .from('email_log')
          .select('id, subject, created_at, delivered')
          .ilike('to_email', creator.email)
          .order('created_at', { ascending: false })
          .limit(60)
      : Promise.resolve({ data: [] as { id: string; subject: string; created_at: string; delivered: boolean }[], error: null }),
  ]);
  const { data: dealRows } = await admin.from('brief_creator_tracking').select('*').eq('creator_id', creatorId).eq('offer_state', 'accepted');
  const dealByBrief = new Map((dealRows ?? []).map((d) => [d.brief_id, d]));
  const { data: droppedRows } = await admin.from('campaign_creators').select('campaign_id').eq('creator_id', creatorId).not('dropped_at', 'is', null);
  const droppedFrom = new Set((droppedRows ?? []).map((d) => d.campaign_id));
  const brandIds = Array.from(new Set((briefs ?? []).map((b) => b.brand_id)));
  const { data: brands } = brandIds.length
    ? await admin.from('brands').select('id, name').in('id', brandIds)
    : { data: [] as { id: string; name: string }[] };
  const briefById = new Map((briefs ?? []).map((b) => [b.id, b]));
  const brandName = new Map((brands ?? []).map((b) => [b.id, b.name]));

  const rowsByBrief = new Map<string, Deliverable[]>();
  for (const d of videos.data) rowsByBrief.set(d.brief_id, [...(rowsByBrief.get(d.brief_id) ?? []), d]);

  const campaigns: CreatorCampaign[] = links.data.map((l) => {
    const brief = briefById.get(l.brief_id);
    const deliverables = groupDeliverables(rowsByBrief.get(l.brief_id) ?? [], dealWork(dealByBrief.get(l.brief_id), brief ?? { videos_needed: null }));
    const recorded = l.commercial_rate ? parseWholeNumber(l.commercial_rate) : null;
    const journey = {
      commercialRate: l.commercial_rate,
      commercialNotes: null,
      commercialsAgreedAt: l.commercials_agreed_at,
      mouLink: null,
      mouHasFile: false,
      mouSentAt: l.mou_sent_at,
      signedMouUploadedAt: l.signed_mou_uploaded_at,
      hasSignedMou: false,
      signedMouLink: null,
      signedMouFeedback: null,
      mouReceivedAt: l.mou_received_at,
      finalizedAt: l.finalized_at,
      shippingStatus: l.shipping_status,
      shippingTracking: null,
      shippedAt: l.shipped_at,
      deliveredAt: l.delivered_at,
      completedAt: l.completed_at,
      paymentCompletedAt: l.payment_completed_at,
      videoDueDate: dueDates.get(`${l.brief_id}:${creatorId}`) ?? null,
    };
    return {
      briefId: l.brief_id,
      brandId: brief?.brand_id ?? '',
      briefTitle: brief?.title ?? 'A brief',
      brandName: brandName.get(brief?.brand_id ?? '') ?? '',
      decision: l.decision,
      // Their part ended: whatever stage it had reached no longer waits on anyone.
      stage: brief?.campaign_id && droppedFrom.has(brief.campaign_id) ? 'Dropped' : deriveJourneyStage({ decision: l.decision, journey, deliverables }, true),
      videoDueDate: journey.videoDueDate,
      // The latest video they sent on this campaign.
      videoSubmittedAt: deliverables.videos.map((v) => v.submitted_at).sort().at(-1) ?? null,
      pay: agreedPay.get(l.brief_id) ?? recorded ?? payByBrief.get(l.brief_id) ?? null,
      completedAt: l.completed_at,
      paymentCompletedAt: l.payment_completed_at,
    };
  });

  const applications: CreatorApplication[] = apps.data.map((a) => ({
    briefId: a.brief_id,
    brandId: briefById.get(a.brief_id)?.brand_id ?? '',
    briefTitle: briefById.get(a.brief_id)?.title ?? 'A brief',
    status: a.status,
    appliedAt: a.applied_at,
  }));

  const emails: CreatorEmail[] =
    emailRows.error && isMissingSchema(emailRows.error)
      ? []
      : (emailRows.data ?? []).map((e) => ({ id: e.id, subject: e.subject, at: e.created_at, delivered: e.delivered }));

  // Payment details are for owners only; the internal team never loads them.
  const [payout, address] = await Promise.all([
    includePayment
      ? admin.from('creator_payout_details').select('*').eq('creator_id', creatorId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    admin.from('creator_shipping_addresses').select('*').eq('creator_id', creatorId).maybeSingle(),
  ]);
  if (payout.error && !isMissingSchema(payout.error)) throw payout.error;
  if (address.error) throw address.error;

  return {
    creator,
    campaigns,
    applications,
    emails,
    stats: creatorStats(campaigns.filter((c) => c.decision === 'accepted')),
    payout: readablePayout(payout.data),
    address: address.data,
  };
}
