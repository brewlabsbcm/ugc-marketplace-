import { cache } from 'react';
import { getCurrentBrand } from '@/lib/auth/current';
import { getInstagramByCreator } from '@/lib/data/instagram';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCreatorPayByBrief } from '@/lib/data/pricing';
import { getVideoDueDates, isMissingSchema } from '@/lib/data/schemaGuard';
import { dealWork } from '@/lib/pieces';
import type { TrackerFields } from '@/lib/tracker';
import { getTrackingByCreator } from '@/lib/data/tracking';
import { linkedCopy } from '@/lib/agreementLinks';
import { createClient } from '@/lib/supabase/server';
import { getCategoryTagsByCreator } from '@/lib/data/admin';
import type {
  Brand,
  Brief,
  Deliverable,
  SocialPlatform,
  BriefApplicationStatus,
  ShippingAddress,
  BriefApproval,
} from '@/lib/types';
import type { Database } from '@/lib/database.types';
import { groupDeliverables, owesVideo, type CreatorDeliverables, type CreatorJourney, type ShortlistEntry } from '@/lib/journeyStage';
import { overdueDays, payFor, productCost, trackerStage, type Who } from '@/lib/tracker';

const IN_REVIEW_STATUSES = new Set(['pending_admin', 'pending_brand']);

/** Every brief_creators column the creator journey reads. */
const JOURNEY_COLUMNS =
  'creator_id, decision, decided_at, commercial_rate, commercial_notes, commercials_agreed_at, mou_link, mou_file_path, mou_sent_at, signed_mou_path, signed_mou_uploaded_at, signed_mou_feedback, mou_received_at, finalized_at, shipping_status, shipping_tracking, shipped_at, delivered_at, completed_at, payment_completed_at';

/** The progress columns a user session may read (migration 0052). A
 *  brand's read uses these; BCN's rate, notes and the agreement files are
 *  left out and come back empty. */
const BRAND_JOURNEY_COLUMNS =
  'creator_id, decision, decided_at, commercials_agreed_at, mou_sent_at, signed_mou_uploaded_at, mou_received_at, finalized_at, shipping_status, shipping_tracking, shipped_at, delivered_at, completed_at, payment_completed_at';
const PRIVATE_JOURNEY_NULLS = {
  commercial_rate: null,
  commercial_notes: null,
  mou_link: null,
  mou_file_path: null,
  signed_mou_path: null,
  signed_mou_feedback: null,
} as const;

type JourneyRow = Pick<
  Database['public']['Tables']['brief_creators']['Row'],
  | 'creator_id'
  | 'decision'
  | 'decided_at'
  | 'commercial_rate'
  | 'commercial_notes'
  | 'commercials_agreed_at'
  | 'mou_link'
  | 'mou_file_path'
  | 'mou_sent_at'
  | 'signed_mou_path'
  | 'signed_mou_uploaded_at'
  | 'signed_mou_feedback'
  | 'mou_received_at'
  | 'finalized_at'
  | 'shipping_status'
  | 'shipping_tracking'
  | 'shipped_at'
  | 'delivered_at'
  | 'completed_at'
  | 'payment_completed_at'
>;

/** A brief_creators row as the journey shape. `includePricing` false (a
 *  brand's read) leaves out what BCN pays the creator and their agreement
 *  link, which are between BCN and the creator. */
function toJourney(l: JourneyRow, dueDate: string | null, includePricing: boolean): CreatorJourney {
  return {
    commercialRate: includePricing ? l.commercial_rate : null,
    commercialNotes: includePricing ? l.commercial_notes : null,
    commercialsAgreedAt: l.commercials_agreed_at,
    mouLink: includePricing ? l.mou_link : null,
    mouHasFile: Boolean(l.mou_file_path),
    mouSentAt: l.mou_sent_at,
    signedMouUploadedAt: l.signed_mou_uploaded_at,
    hasSignedMou: Boolean(l.signed_mou_path),
    signedMouLink: includePricing ? linkedCopy(l.signed_mou_path) : null,
    signedMouFeedback: l.signed_mou_feedback,
    mouReceivedAt: l.mou_received_at,
    finalizedAt: l.finalized_at,
    shippingStatus: l.shipping_status,
    shippingTracking: l.shipping_tracking,
    shippedAt: l.shipped_at,
    deliveredAt: l.delivered_at,
    completedAt: l.completed_at,
    paymentCompletedAt: l.payment_completed_at,
    videoDueDate: dueDate,
  };
}

/** Where a brief's creators stand, for the Briefs and Brands lists: how
 *  many are with whom (lib/tracker.ts), what's overdue, and the money. */
export interface BriefTrackerSummary {
  who: Record<Who, number>;
  overdue: number;
  /** The soonest video due date still waiting on a creator. */
  nextDue: string | null;
  /** Rate x videos, added up over the creators working on it. */
  pay: number;
  productCost: number;
  paid: number;
  /** Creators confirmed on it, and how many of those have been paid. */
  accepted: number;
  paidCount: number;
}

export interface BriefRow extends Brief {
  shortlist_count: number;
  /** Of the accepted creators: video approved, some deliverable in review
   *  (with admin or the brand), or nothing outstanding on either side:
   *  i.e. the creator hasn't submitted yet, or was rejected and hasn't
   *  resubmitted. Lets BriefList show progress without opening the brief. */
  accepted_count: number;
  completed_count: number;
  in_review_count: number;
  awaiting_creator_count: number;
  tracker: BriefTrackerSummary;
  /** BCN's price per creator (migration 0041), null until set: what each
   *  creator on the brief is paid. */
  creatorPay: number | null;
}

const emptyWho = (): Record<Who, number> => ({ bcn: 0, creator: 0, brand: 0, done: 0, out: 0 });

/**
 * Shared by getBriefsForBrand and getAllBriefs: given briefs that already
 * carry a shortlist_count, batch-attach progress across the whole set in a
 * handful of queries, not one per brief.
 */
async function attachProgress<T extends Brief & { shortlist_count: number }>(
  supabase: SupabaseClient<Database>,
  briefs: T[]
): Promise<(T & Omit<BriefRow, keyof Brief | 'shortlist_count'>)[]> {
  const briefIds = briefs.map((b) => b.id);
  if (briefIds.length === 0) return [];

  const [
    { data: links, error: linksError },
    { data: deliverables, error: deliverablesError },
    { data: approvals, error: approvalsError },
    dueDates,
    tracking,
    payByBrief,
  ] = await Promise.all([
    supabase.from('brief_creators').select(`brief_id, ${JOURNEY_COLUMNS}`).in('brief_id', briefIds),
    supabase.from('deliverables').select('*').in('brief_id', briefIds),
    supabase.from('brief_approvals').select('*').in('brief_id', briefIds).order('created_at', { ascending: false }),
    getVideoDueDates(supabase, briefIds),
    getTrackingByCreator(supabase, briefIds, { includeInvoice: false }),
    getCreatorPayByBrief(supabase, briefIds),
  ]);
  if (linksError) throw linksError;
  if (deliverablesError) throw deliverablesError;
  if (approvalsError) throw approvalsError;

  const deliverableRows = new Map<string, Deliverable[]>();
  for (const d of deliverables) {
    const key = `${d.brief_id}:${d.creator_id}`;
    deliverableRows.set(key, [...(deliverableRows.get(key) ?? []), d]);
  }
  const approvalIndex = new Map<string, BriefApproval[]>();
  for (const a of approvals) {
    const key = `${a.brief_id}:${a.creator_id}`;
    approvalIndex.set(key, [...(approvalIndex.get(key) ?? []), a]);
  }
  const linksByBrief = new Map<string, (JourneyRow & { brief_id: string })[]>();
  for (const l of links as (JourneyRow & { brief_id: string })[]) {
    linksByBrief.set(l.brief_id, [...(linksByBrief.get(l.brief_id) ?? []), l]);
  }

  return briefs.map((brief) => {
    let accepted = 0;
    let completed = 0;
    let inReview = 0;
    let awaitingCreator = 0;
    const summary: BriefTrackerSummary = {
      who: emptyWho(),
      overdue: 0,
      nextDue: null,
      pay: 0,
      productCost: 0,
      paid: 0,
      accepted: 0,
      paidCount: 0,
    };

    for (const l of linksByBrief.get(brief.id) ?? []) {
      const key = `${brief.id}:${l.creator_id}`;
      const entry = {
        decision: l.decision,
        journey: toJourney(l, dueDates.get(key) ?? null, true),
        deliverables: groupDeliverables(deliverableRows.get(key) ?? [], dealWork(agreedDeal(tracking.get(key)), brief)),
        approvals: approvalIndex.get(key) ?? [],
        tracking: tracking.get(key) ?? null,
      };
      summary.who[trackerStage(entry, brief.product_needed === true).who] += 1;
      if (l.decision !== 'accepted') continue;

      accepted += 1;
      summary.accepted += 1;
      if (l.payment_completed_at) summary.paidCount += 1;
      const late = overdueDays(entry);
      if (late > 0) summary.overdue += 1;
      const due = entry.journey.videoDueDate;
      const waiting = owesVideo(entry.deliverables);
      if (due && waiting && !l.completed_at && (!summary.nextDue || due < summary.nextDue)) summary.nextDue = due;
      const pay = payFor(entry, payByBrief.get(brief.id) ?? null);
      summary.pay += pay ?? 0;
      if (l.payment_completed_at) summary.paid += pay ?? 0;
      summary.productCost += productCost(entry.tracking) ?? 0;

      // "Completed" is admin's own explicit mark, not just a proxy (video
      // approval): the campaign journey has real steps after that.
      if (l.completed_at) {
        completed += 1;
        continue;
      }
      if (entry.deliverables.videos.some((v) => IN_REVIEW_STATUSES.has(v.status))) inReview += 1;
      else awaitingCreator += 1;
    }

    return {
      ...brief,
      accepted_count: accepted,
      completed_count: completed,
      in_review_count: inReview,
      awaiting_creator_count: awaitingCreator,
      tracker: summary,
      creatorPay: payByBrief.get(brief.id) ?? null,
    };
  });
}

export async function getBriefsForBrand(brandId: string): Promise<BriefRow[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('briefs')
    .select('*, brief_creators(count)')
    .eq('brand_id', brandId)
    // A brand's draft isn't sent to BCN yet, so admin never lists it.
    .neq('review_status', 'draft')
    .order('created_at', { ascending: false });
  if (error) throw error;

  const briefs = data.map((row) => {
    const { brief_creators, ...brief } = row as typeof row & { brief_creators: { count: number }[] };
    return { ...brief, shortlist_count: brief_creators[0]?.count ?? 0 };
  });

  return attachProgress(supabase, briefs);
}

export interface BriefWithBrand extends BriefRow {
  brandName: string;
  /** Find work applications on this brief still waiting for BCN. */
  waitingApplications: number;
}

/** Every brief across every brand, the flat "Campaigns" list, so admin
 *  doesn't have to open each brand to see what's active where. */
export async function getAllBriefs(): Promise<BriefWithBrand[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('briefs')
    .select('*, brief_creators(count), brands(name)')
    .neq('review_status', 'draft')
    .order('created_at', { ascending: false });
  if (error) throw error;

  const briefs = data.map((row) => {
    const { brief_creators, brands, ...brief } = row as typeof row & {
      brief_creators: { count: number }[];
      brands: { name: string } | null;
    };
    return { ...brief, shortlist_count: brief_creators[0]?.count ?? 0, brandName: brands?.name ?? '' };
  });

  const [withProgress, { data: waiting, error: waitingError }] = await Promise.all([
    attachProgress(supabase, briefs),
    supabase.from('brief_applications').select('brief_id').eq('status', 'pending'),
  ]);
  if (waitingError) throw waitingError;
  const waitingByBrief = new Map<string, number>();
  for (const { brief_id } of waiting) waitingByBrief.set(brief_id, (waitingByBrief.get(brief_id) ?? 0) + 1);

  return withProgress.map((b) => ({
    ...b,
    waitingApplications: waitingByBrief.get(b.id) ?? 0,
  }));
}

// Pure shapes/functions live in lib/journeyStage.ts (no server-only
// imports) and are re-exported here for every existing server-side `import
// type {...} from '@/lib/data/brief'` call site. Re-exporting the two real
// functions (deriveJourneyStage/deriveChecklist) would NOT make them safe
// for a 'use client' component to import from here, importing any real
// value from this file still pulls in this module's own server-only
// imports (createAdminClient, etc.) at bundle time. Client components must
// import those two directly from '@/lib/journeyStage' instead, see
// CreatorJourney.tsx and BrandShortlist.tsx.
export type { CreatorDeliverables, CreatorJourney, ShortlistEntry } from '@/lib/journeyStage';
export { deriveJourneyStage, deriveChecklist } from '@/lib/journeyStage';

/** Only the safe fields, at the query itself, never phone/email/city, for
 *  either the admin or the brand's own read of a shortlist. */
async function getInstagramHandlesByCreator(
  supabase: SupabaseClient<Database>,
  creatorIds: string[]
): Promise<Map<string, { handle: string; followers: number | null }>> {
  const { data, error } = await supabase
    .from('creator_social_profiles')
    .select('creator_id, platform, handle, follower_count')
    .in('creator_id', creatorIds);
  if (error) throw error;

  const byCreator = new Map<string, { handle: string; followers: number | null }>();
  for (const row of data as { creator_id: string; platform: SocialPlatform; handle: string; follower_count: number | null }[]) {
    if (row.platform === 'instagram') byCreator.set(row.creator_id, { handle: row.handle, followers: row.follower_count });
  }
  return byCreator;
}

/** Admin-only (see `includePricing`'s gate in getShortlist below, which
 *  also controls this), a brand never has a reason to see where a creator
 *  lives, only admin arranging a shipment does. */
async function getShippingAddressByCreator(
  supabase: SupabaseClient<Database>,
  creatorIds: string[]
): Promise<Map<string, ShippingAddress>> {
  const { data, error } = await supabase.from('creator_shipping_addresses').select('*').in('creator_id', creatorIds);
  if (error) throw error;

  const byCreator = new Map<string, ShippingAddress>();
  for (const row of data as ShippingAddress[]) byCreator.set(row.creator_id, row);
  return byCreator;
}

/** Admin-only (same gate as getShippingAddressByCreator above), every
 *  "send to brand for approval" request raised for this brief, grouped by
 *  creator, newest first. */
async function getApprovalsByCreator(
  supabase: SupabaseClient<Database>,
  briefId: string
): Promise<Map<string, BriefApproval[]>> {
  const { data, error } = await supabase
    .from('brief_approvals')
    .select('*')
    .eq('brief_id', briefId)
    .order('created_at', { ascending: false });
  if (error) throw error;

  const byCreator = new Map<string, BriefApproval[]>();
  for (const row of data as BriefApproval[]) {
    const list = byCreator.get(row.creator_id) ?? [];
    list.push(row);
    byCreator.set(row.creator_id, list);
  }
  return byCreator;
}

/** A creator's portfolio, the fallback when there's no Instagram to show,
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
 * Deliverables, keyed by which client fetches them, unlike the other
 * enrichment helpers above, this one is deliberately NOT escalated to the
 * service-role client. Whether a brand sees a `pending_admin` deliverable
 * at all is the actual business rule (admin reviews first), not an RLS gap
 * to route around, so this always queries through whichever client
 * `getShortlist` was given, admin or the brand's own RLS-bound session.
 */
async function getDeliverablesByCreator(authClient: SupabaseClient<Database>, briefId: string): Promise<Map<string, Deliverable[]>> {
  const { data, error } = await authClient.from('deliverables').select('*').eq('brief_id', briefId);
  if (error) throw error;

  const rows = new Map<string, Deliverable[]>();
  for (const d of data) rows.set(d.creator_id, [...(rows.get(d.creator_id) ?? []), d]);
  return rows;
}

/** A deal's counts, once it's agreed; before that what they owe is the brief's. */
const agreedDeal = (t: TrackerFields | null | undefined) => (t?.dealState === 'accepted' ? { videos: t.dealVideos ?? null, statics: t.dealStatics ?? 0 } : null);

/**
 * `authClient` (RLS-bound for a brand, admin for the admin surface) is what
 * decides which brief_creators rows the caller is allowed to see at all:
 * that's the real authorization boundary. Once that query returns a set of
 * creator_ids, fetching their display details always goes through the
 * service-role client: creators/creator_categories/creator_social_profiles
 * have no RLS policy granting a brand read access at all (only a creator
 * can read their own row), so running the enrichment queries through a
 * brand's own session silently returns nothing, not an error, just a
 * blank name. Escalating only this part is safe because the creator_ids
 * being looked up already passed the RLS-scoped authorization query above.
 *
 * `includePricing` gates `creators.rate_band`, a creator's self-declared
 * asking rate, admin-only information. `getBrief` (admin) leaves it on;
 * `getBrandDashboard` (brand) turns it off. The column is still fetched
 * from Postgres either way (a single static `.select()` string keeps
 * Supabase's typed query builder happy), what actually keeps price out of
 * a brand session is that `rateBand` is only ever placed on the returned
 * `ShortlistEntry` when this is true, so the real value never crosses into
 * the response a brand's client components receive.
 */
async function getShortlist(
  authClient: SupabaseClient<Database>,
  briefId: string,
  includePricing = true,
  includeInvoice = false,
  /** What the brief asks each creator for, until they have a deal of their own. */
  counts: { videos_needed: number | null; statics_needed?: number | null } = { videos_needed: null }
): Promise<ShortlistEntry[]> {
  // A plain string: the two column lists are checked by JourneyRow below.
  const columns: string = includePricing ? JOURNEY_COLUMNS : BRAND_JOURNEY_COLUMNS;
  const { data: rows, error: linksError } = await authClient
    .from('brief_creators')
    .select(columns)
    .eq('brief_id', briefId);
  if (linksError) throw linksError;
  const links = (rows as unknown as Partial<JourneyRow>[]).map(
    (l) => ({ ...PRIVATE_JOURNEY_NULLS, ...l }) as JourneyRow
  );
  if (links.length === 0) return [];

  const creatorIds = links.map((l) => l.creator_id);
  const admin = createAdminClient();

  const [
    { data: creators, error: creatorsError },
    categoriesByCreator,
    instagramByCreator,
    sampleLinksByCreator,
    deliverablesByCreator,
    shippingAddressByCreator,
    approvalsByCreator,
    trackingByCreator,
    verifiedByCreator,
    { data: dealRows },
  ] = await Promise.all([
    admin.from('creators').select('id, full_name, city, content_styles, languages, rate_band, turnaround').in('id', creatorIds),
    getCategoryTagsByCreator(admin, creatorIds),
    getInstagramHandlesByCreator(admin, creatorIds),
    getSampleLinksByCreator(admin, creatorIds),
    getDeliverablesByCreator(authClient, briefId),
    // Same admin-only gate as rateBand below, a brand's own dashboard read
    // (includePricing = false) never needs a creator's address or the
    // internal approvals-sent-so-far list (the brand's own Approvals tab
    // reads brief_approvals directly, scoped by its own RLS).
    includePricing ? getShippingAddressByCreator(admin, creatorIds) : Promise.resolve(new Map<string, ShippingAddress>()),
    includePricing ? getApprovalsByCreator(admin, briefId) : Promise.resolve(new Map<string, BriefApproval[]>()),
    includePricing ? getTrackingByCreator(admin, [briefId], { includeInvoice }) : Promise.resolve(null),
    getInstagramByCreator(creatorIds),
    // How many pieces each agreed to (never the fee: this also feeds the brand's view).
    admin.from('brief_creator_tracking').select('*').eq('brief_id', briefId).eq('offer_state', 'accepted'),
  ]);
  const workOf = (id: string) => dealWork((dealRows ?? []).find((d) => d.creator_id === id), counts);
  const dueDates = await getVideoDueDates(authClient, [briefId]);
  if (creatorsError) throw creatorsError;

  const detailsById = new Map(
    (
      creators as {
        id: string;
        full_name: string;
        city: string;
        content_styles: string[];
        languages: string[];
        rate_band: string | null;
        turnaround: string | null;
      }[]
    ).map((c) => [c.id, c])
  );

  return links.map((l) => {
    const details = detailsById.get(l.creator_id);
    return {
      creatorId: l.creator_id,
      fullName: details?.full_name ?? '',
      categories: categoriesByCreator.get(l.creator_id) ?? [],
      instagramHandle: instagramByCreator.get(l.creator_id)?.handle ?? null,
      instagramFollowers:
        verifiedByCreator.get(l.creator_id)?.followers ?? instagramByCreator.get(l.creator_id)?.followers ?? null,
      verifiedInstagram: verifiedByCreator.get(l.creator_id) ?? null,
      city: details?.city ?? '',
      sampleLinks: sampleLinksByCreator.get(l.creator_id) ?? [],
      contentStyles: details?.content_styles ?? [],
      languages: details?.languages ?? [],
      rateBand: includePricing ? details?.rate_band ?? '' : '',
      decision: l.decision,
      decidedAt: l.decided_at,
      deliverables: groupDeliverables(deliverablesByCreator.get(l.creator_id) ?? [], workOf(l.creator_id)),
      shippingAddress: shippingAddressByCreator.get(l.creator_id) ?? null,
      approvals: approvalsByCreator.get(l.creator_id) ?? [],
      ...(trackingByCreator && {
        tracking: trackingByCreator.get(`${briefId}:${l.creator_id}`) ?? null,
        turnaround: details?.turnaround ?? null,
      }),
      journey: toJourney(l, dueDates.get(`${briefId}:${l.creator_id}`) ?? null, includePricing),
    };
  });
}

/** Empty array means "open to all categories", same convention the RLS
 *  policies use (migration 0032): no rows in brief_target_categories for a
 *  brief, no restriction. */
export async function getBriefTargetCategoryIds(
  supabase: SupabaseClient<Database>,
  briefId: string
): Promise<string[]> {
  const { data, error } = await supabase.from('brief_target_categories').select('category_id').eq('brief_id', briefId);
  if (error) throw error;
  return data.map((r) => r.category_id);
}

export async function getBrief(
  briefId: string,
  { includeInvoice = false }: { includeInvoice?: boolean } = {}
): Promise<{
  brief: Brief;
  brand: Brand;
  shortlist: ShortlistEntry[];
  targetCategoryIds: string[];
  /** BCN's price per creator (migration 0041), null until set. */
  creatorPay: number | null;
} | null> {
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

  const [shortlist, targetCategoryIds, payByBrief] = await Promise.all([
    getShortlist(supabase, briefId, true, includeInvoice, brief),
    getBriefTargetCategoryIds(supabase, briefId),
    getCreatorPayByBrief(supabase, [briefId]),
  ]);

  return { brief, brand, shortlist, targetCategoryIds, creatorPay: payByBrief.get(briefId) ?? null };
}

export interface AdminApplicationRow {
  id: string;
  creatorId: string;
  creatorName: string;
  message: string | null;
  /** Migration 0058: a different fee they suggested per video, and why. */
  suggestedFee: number | null;
  feeReason: string | null;
  status: BriefApplicationStatus;
  appliedAt: string;
  briefId: string;
  briefTitle: string;
  brandId: string;
  brandName: string;
}

/** Every pending self-serve application (migration 0025) to one specific
 *  brief, lives inside that brief's own Actions tab (BriefActions.tsx)
 *  now, next to the shortlist it feeds into, rather than on a separate
 *  cross-brief /admin/approvals page admin had to cross-reference against
 *  whichever brief each row belonged to. */
export async function getApplicationsForBrief(briefId: string): Promise<AdminApplicationRow[]> {
  const supabase = createAdminClient();

  const pending = (columns: string) =>
    supabase.from('brief_applications').select(columns).eq('brief_id', briefId).eq('status', 'pending').order('applied_at', { ascending: true });
  const [first, { data: brief, error: briefError }] = await Promise.all([
    pending('id, brief_id, creator_id, message, status, applied_at, suggested_fee, fee_reason'),
    supabase.from('briefs').select('title, brand_id').eq('id', briefId).single(),
  ]);
  // Before migration 0058 there's no suggested fee: read without it.
  const { data: rows, error } = first.error && isMissingSchema(first.error) ? await pending('id, brief_id, creator_id, message, status, applied_at') : first;
  if (error) throw error;
  const applications = (rows ?? []) as unknown as { id: string; brief_id: string; creator_id: string; message: string | null; status: BriefApplicationStatus; applied_at: string; suggested_fee?: number | null; fee_reason?: string | null }[];
  if (briefError) throw briefError;
  if (applications.length === 0) return [];

  const creatorIds = [...new Set(applications.map((a) => a.creator_id))];
  const { data: creators, error: creatorsError } = await supabase
    .from('creators')
    .select('id, full_name')
    .in('id', creatorIds);
  if (creatorsError) throw creatorsError;

  const { data: brand } = await supabase.from('brands').select('name').eq('id', brief.brand_id).maybeSingle();
  const nameByCreatorId = new Map((creators as { id: string; full_name: string }[]).map((c) => [c.id, c.full_name]));

  return applications.map((a) => ({
    id: a.id,
    briefId: a.brief_id,
    briefTitle: brief.title,
    brandId: brief.brand_id,
    brandName: brand?.name ?? '',
    creatorId: a.creator_id,
    creatorName: nameByCreatorId.get(a.creator_id) ?? 'Unknown',
    message: a.message,
    suggestedFee: a.suggested_fee ?? null,
    feeReason: a.fee_reason ?? null,
    status: a.status,
    appliedAt: a.applied_at,
  }));
}

export interface BrandDashboardBrief {
  brief: Brief;
  shortlist: ShortlistEntry[];
}

/** The brand's own view: every brief they have, each with its shortlist. */
export const getBrandDashboard = cache(async (): Promise<{ brand: Brand; briefs: BrandDashboardBrief[] } | null> => {
  const supabase = createClient();
  const brand = await getCurrentBrand();
  if (!brand) return null;

  // Service role, scoped to the brand found through its own session above:
  // the brand's price columns (max_budget, estimated_pay) and BCN's internal
  // ones aren't readable by any user session (migration 0046).
  const { data: briefRows, error: briefsError } = await createAdminClient()
    .from('briefs')
    .select('*')
    .eq('brand_id', brand.id)
    .order('created_at', { ascending: false });
  if (briefsError) throw briefsError;

  const briefs = await Promise.all(
    briefRows.map(async (brief) => ({ brief, shortlist: await getShortlist(supabase, brief.id, false, false, brief) }))
  );

  return { brand, briefs };
});

export interface ReturnedBrief {
  id: string;
  brand_id: string;
  brandName: string;
  title: string;
  returnNote: string | null;
  returnedAt: string;
}

/** Brand requests BCN sent back with questions (migration 0049): drafts
 *  again on the brand's side, still listed under Briefs → Requests as "With
 *  the brand" until they send them again. Empty before 0049. */
export async function getReturnedBriefs(): Promise<ReturnedBrief[]> {
  const { data, error } = await createAdminClient()
    .from('briefs')
    .select('id, brand_id, title, return_note, returned_at, brands(name)')
    .eq('review_status', 'draft')
    .not('returned_at', 'is', null)
    .order('returned_at', { ascending: false });
  if (error) {
    if (!isMissingSchema(error)) throw error;
    return [];
  }
  return (data as unknown as {
    id: string;
    brand_id: string;
    title: string;
    return_note: string | null;
    returned_at: string;
    brands: { name: string } | null;
  }[]).map((b) => ({
    id: b.id,
    brand_id: b.brand_id,
    brandName: b.brands?.name ?? '',
    title: b.title,
    returnNote: b.return_note,
    returnedAt: b.returned_at,
  }));
}
