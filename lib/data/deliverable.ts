import { getAuthUserId } from '@/lib/auth/current';
import { linkedCopy } from '@/lib/agreementLinks';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getVideoDueDates, isMissingSchema } from '@/lib/data/schemaGuard';
import { getAgreedPayByBrief, getCreatorPayByBrief } from '@/lib/data/pricing';
import { parseWholeNumber } from '@/lib/schemas/brief';
import { dealWork, paidWork, workSum, workTotal } from '@/lib/pieces';
import type { CreatorDeliverables } from '@/lib/data/brief';
import { groupDeliverables, videoSlots, type CreatorJourney } from '@/lib/journeyStage';
import { creatorSchedule, type ScheduleRow } from '@/lib/domain/schedule';
import { todayIST } from '@/lib/dates';
import type { Deliverable, BriefDecision } from '@/lib/types';

/**
 * The creator's own view of the briefs they're accepted on. Runs under
 * their real Supabase session, RLS on briefs/brief_creators/deliverables
 * (migration 0009) is what actually scopes this to their own rows.
 *
 * `brands.name` is the one field with no creator-facing RLS policy at all
 * (only a brand can read its own row), so, same reasoning as
 * getBrandDashboard() escalating to read a creator's name, that one lookup
 * goes through the service-role client once the RLS-scoped query above has
 * already proven which briefs this creator is actually accepted on.
 */
export interface MyBriefView {
  briefId: string;
  title: string;
  message: string;
  brandName: string;
  decision: BriefDecision;
  deliverables: CreatorDeliverables;
  journey: CreatorJourney;
  /** Whether the creator gets the brand's product, and about it (migration 0043). */
  product: { needed: boolean; details: string | null; returnAfter: boolean };
  /** Every version of each video they've sent and BCN's answer, oldest
   *  first, by the video's id (one entry per Video 1, Video 2, ...). */
  videoHistory: Record<string, VideoVersion[]>;
  /** What BCN pays them for this campaign, in rupees, when known: the
   *  recorded rate when it's a number, else the brief's creator pay. */
  pay: number | null;
  /** When their invoice for this campaign came in (migration 0048), and
   *  whether it's a link (else a stored file). */
  invoice: { receivedAt: string | null; isLink: boolean; sentBack: { reason: string | null; on: string | null } | null };
  /** What they agreed to, line by line. */
  terms: string | null;
  /** Their steps and dates (lib/domain/schedule.ts); empty with no date set. */
  schedule: ScheduleRow[];
  /** BCN has the campaign on hold. */
  paused: boolean;
  /** Why a video can't be sent yet, or null when it can. The same rule the database holds (migration 0068). */
  videoLock: string | null;
  /** BCN marked the product late, lost or damaged. */
  productProblem: 'late' | 'lost' | 'damaged' | null;
}

export interface VideoVersion {
  revision: number;
  content: string;
  submittedAt: string;
  status: string;
  feedback: string | null;
  decidedAt: string | null;
}

export async function getMyBriefs(): Promise<MyBriefView[]> {
  const supabase = createClient();

  const userId = await getAuthUserId();
  if (!userId) return [];

  // Start from the creator's own accepted brief_creators rows, not from
  // `briefs`: since Find work (migrations 0025/0032) a creator can also
  // read every open brief, and reading `briefs` directly pulled all of
  // those in here as campaigns. RLS ("creator reads own accepted
  // brief_creators", migration 0009) scopes these rows to the caller; the
  // decision filter keeps it to briefs they were actually picked for.
  // Only the progress columns: a user session can't read the agreement
  // columns (migration 0052), so those are read below with the service
  // role, scoped to this creator's own rows. BCN's rate and notes are
  // never read for a creator.
  const { data: progress, error: linksError } = await supabase
    .from('brief_creators')
    .select(
      'brief_id, creator_id, decision, commercials_agreed_at, mou_sent_at, signed_mou_uploaded_at, mou_received_at, finalized_at, shipping_status, shipping_tracking, shipped_at, delivered_at, completed_at, payment_completed_at'
    )
    .eq('decision', 'accepted');
  if (linksError) throw linksError;
  if (progress.length === 0) return [];

  const { data: agreementRows, error: agreementError } = await createAdminClient()
    .from('brief_creators')
    .select('brief_id, mou_link, mou_file_path, signed_mou_path, signed_mou_feedback')
    .eq('creator_id', progress[0].creator_id)
    .in(
      'brief_id',
      progress.map((l) => l.brief_id)
    );
  if (agreementError) throw agreementError;
  const agreementByBrief = new Map(agreementRows.map((r) => [r.brief_id, r]));
  const links = progress.map((l) => ({
    ...l,
    commercial_rate: null,
    commercial_notes: null,
    mou_link: agreementByBrief.get(l.brief_id)?.mou_link ?? null,
    mou_file_path: agreementByBrief.get(l.brief_id)?.mou_file_path ?? null,
    signed_mou_path: agreementByBrief.get(l.brief_id)?.signed_mou_path ?? null,
    signed_mou_feedback: agreementByBrief.get(l.brief_id)?.signed_mou_feedback ?? null,
  }));

  // Only the columns a creator may read (migration 0046): no brand price,
  // brand email or BCN owner.
  const { data: briefs, error } = await supabase
    .from('briefs')
    .select('id, brand_id, title, message, created_at, product_needed, product_details, product_return, videos_needed')
    .in(
      'id',
      links.map((l) => l.brief_id)
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  if (briefs.length === 0) return [];

  const briefIds = briefs.map((b) => b.id);
  const brandIds = Array.from(new Set(briefs.map((b) => b.brand_id)));
  const admin = createAdminClient();

  const [{ data: brands, error: brandsError }, { data: deliverableRows, error: deliverablesError }, dueDates, payByBrief, agreedPay, invoices] =
    await Promise.all([
      admin.from('brands').select('id, name').in('id', brandIds),
      supabase.from('deliverables').select('*').in('brief_id', briefIds),
      getVideoDueDates(supabase, briefIds),
      // Service role: a creator can only read pricing on briefs open in Find
      // work, and these are briefs they're already accepted on (RLS above).
      getCreatorPayByBrief(admin, briefIds),
      // What they agreed (videos x fee): the pay they are shown, never the brief's starting fee.
      getAgreedPayByBrief(admin, progress[0].creator_id, briefIds),
      // Service role, scoped to this creator's own rows: the tracker has no
      // creator policy (migration 0048).
      admin
        .from('brief_creator_tracking')
        .select('*')
        .eq('creator_id', progress[0].creator_id)
        .in('brief_id', briefIds),
    ]);
  if (brandsError) throw brandsError;
  if (invoices.error && !isMissingSchema(invoices.error)) throw invoices.error;
  const invoiceByBrief = new Map((invoices.data ?? []).map((r) => [r.brief_id, r]));
  if (deliverablesError) throw deliverablesError;

  const brandNameById = new Map((brands as { id: string; name: string }[]).map((b) => [b.id, b.name]));
  const linkByBrief = new Map(links.map((l) => [l.brief_id, l]));

  const rowsByBrief = new Map<string, Deliverable[]>();
  for (const d of deliverableRows as Deliverable[]) rowsByBrief.set(d.brief_id, [...(rowsByBrief.get(d.brief_id) ?? []), d]);

  const videoIds = (deliverableRows as Deliverable[]).filter((d) => d.type === 'video').map((d) => d.id);
  const historyByDeliverable = new Map<string, VideoVersion[]>();
  if (videoIds.length) {
    const { data: revisions, error: revisionsError } = await supabase
      .from('deliverable_revisions')
      .select('deliverable_id, revision, content, submitted_at, status, feedback, decided_at')
      .in('deliverable_id', videoIds)
      .order('revision', { ascending: true });
    if (revisionsError && !isMissingSchema(revisionsError)) throw revisionsError;
    for (const r of revisions ?? []) {
      const list = historyByDeliverable.get(r.deliverable_id) ?? [];
      list.push({
        revision: r.revision,
        content: r.content,
        submittedAt: r.submitted_at,
        status: r.status,
        feedback: r.feedback,
        decidedAt: r.decided_at,
      });
      historyByDeliverable.set(r.deliverable_id, list);
    }
  }

  // Dates and campaign state, read for these briefs only: a creator's session can't read either.
  const [{ data: briefCampaigns }, { data: planRows }, { data: extraRows }] = await Promise.all([
    admin.from('briefs').select('id, campaign_id, deadline').in('id', briefIds),
    admin.from('brief_plan').select('brief_id, final_delivery_on').in('brief_id', briefIds),
    admin.from('brief_creators').select('*').eq('creator_id', progress[0].creator_id).in('brief_id', briefIds),
  ]);
  const campaignIds = [...new Set((briefCampaigns ?? []).map((x) => x.campaign_id).filter(Boolean))] as string[];
  const { data: campaignRows } = campaignIds.length ? await admin.from('campaigns').select('id, status').in('id', campaignIds) : { data: [] };
  // Their own invoices: one BCN sent back, with nothing sent since, is waiting on them.
  const { data: invoiceRows } = campaignIds.length
    ? await admin.from('invoices').select('campaign_id, status, return_reason, decided_at').eq('creator_id', progress[0].creator_id).in('campaign_id', campaignIds).neq('status', 'void').order('sent_at', { ascending: false })
    : { data: [] };
  const sentBackFor = (campaignId: string | null | undefined) => {
    const mine = (invoiceRows ?? []).filter((i) => i.campaign_id === campaignId);
    if (!mine.length || mine.some((i) => i.status !== 'returned')) return null;
    return { reason: mine[0].return_reason, on: mine[0].decided_at };
  };

  return briefs.map((b) => {
    const link = linkByBrief.get(b.id);
    const deal = invoiceByBrief.get(b.id);
    const deliverables = groupDeliverables(rowsByBrief.get(b.id) ?? [], dealWork(deal?.offer_state === 'accepted' ? deal : null, b));
    const recordedPay = link?.commercial_rate ? parseWholeNumber(link.commercial_rate) : null;
    const where = (briefCampaigns ?? []).find((x) => x.id === b.id);
    const paused = (campaignRows ?? []).find((c) => c.id === where?.campaign_id)?.status === 'paused';
    const extra = (extraRows ?? []).find((x) => x.brief_id === b.id);
    const scriptReady = deliverables.scripts.some((s) => s.status === 'approved');
    const agreed = Boolean(link?.mou_received_at);
    const needsProduct = b.product_needed ?? false;
    const videoDue = dueDates.get(`${b.id}:${progress[0].creator_id}`) ?? null;
    const submitted = deliverables.videos.filter((v) => v.status !== 'rejected').length;
    const schedule = link?.completed_at
      ? []
      : creatorSchedule({
          finalDelivery: (planRows ?? []).find((p) => p.brief_id === b.id)?.final_delivery_on ?? where?.deadline ?? null,
          extraDays: extra?.extra_days ?? 0,
          videoDue,
          today: todayIST(),
          paused,
          needsProduct,
          done: {
            agreement: agreed || Boolean(link?.finalized_at),
            product: link?.shipping_status === 'delivered',
            script: scriptReady,
            video: submitted >= videoSlots(deliverables),
          },
        });
    const videoLock = paused
      ? 'The campaign is on hold. BCN will tell you when it carries on.'
      : !agreed
        ? 'Unlocks when your agreement is signed and checked.'
        : !scriptReady
          ? 'Unlocks when your script is ready.'
          : needsProduct && link?.shipping_status !== 'delivered'
            ? 'Unlocks when the product has reached you.'
            : null;
    const agreedWork = deal?.offer_state === 'accepted' ? paidWork(deal) : null;
    return {
      terms: agreedWork && workTotal(agreedWork) > 0 ? workSum(agreedWork) : null,
      schedule,
      paused,
      videoLock,
      productProblem: extra?.product_problem ?? null,
      briefId: b.id,
      title: b.title,
      message: b.message,
      brandName: brandNameById.get(b.brand_id) ?? '',
      decision: link?.decision ?? 'pending',
      deliverables,
      product: { needed: b.product_needed ?? false, details: b.product_details ?? null, returnAfter: b.product_return ?? false },
      videoHistory: Object.fromEntries(deliverables.videos.map((v) => [v.id, historyByDeliverable.get(v.id) ?? []])),
      pay: agreedPay.get(b.id) ?? recordedPay ?? payByBrief.get(b.id) ?? null,
      invoice: {
        receivedAt: invoiceByBrief.get(b.id)?.invoice_received_at ?? null,
        isLink: Boolean(linkedCopy(invoiceByBrief.get(b.id)?.invoice_link)),
        sentBack: sentBackFor(where?.campaign_id),
      },
      journey: {
        commercialRate: link?.commercial_rate ?? null,
        commercialNotes: link?.commercial_notes ?? null,
        commercialsAgreedAt: link?.commercials_agreed_at ?? null,
        mouLink: link?.mou_link ?? null,
        mouHasFile: Boolean(link?.mou_file_path),
        mouSentAt: link?.mou_sent_at ?? null,
        signedMouUploadedAt: link?.signed_mou_uploaded_at ?? null,
        hasSignedMou: Boolean(link?.signed_mou_path),
        signedMouLink: linkedCopy(link?.signed_mou_path),
        signedMouFeedback: link?.signed_mou_feedback ?? null,
        mouReceivedAt: link?.mou_received_at ?? null,
        finalizedAt: link?.finalized_at ?? null,
        shippingStatus: link?.shipping_status ?? 'not_shipped',
        shippingTracking: link?.shipping_tracking ?? null,
        shippedAt: link?.shipped_at ?? null,
        deliveredAt: link?.delivered_at ?? null,
        completedAt: link?.completed_at ?? null,
        paymentCompletedAt: link?.payment_completed_at ?? null,
        videoDueDate: dueDates.get(`${b.id}:${link?.creator_id}`) ?? null,
      },
    };
  });
}
