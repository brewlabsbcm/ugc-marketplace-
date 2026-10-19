import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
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
import type { CreatorDeliverables, ShortlistEntry } from '@/lib/journeyStage';

const IN_REVIEW_STATUSES = new Set(['pending_admin', 'pending_brand']);

/**
 * Briefs, scoped to a brand. Admin-side reads use the service role, gated
 * by the admin session cookie. The brand's own dashboard read uses the
 * RLS-bound client — RLS on briefs/brief_creators (migration 0008) is the
 * actual boundary there, same as it already is for creators.
 */

export interface BriefRow extends Brief {
  shortlist_count: number;
  /** Of the accepted creators: video approved, some deliverable in review
   *  (with admin or the brand), or nothing outstanding on either side —
   *  i.e. the creator hasn't submitted yet, or was rejected and hasn't
   *  resubmitted. Lets BriefList show progress without opening the brief. */
  accepted_count: number;
  completed_count: number;
  in_review_count: number;
  awaiting_creator_count: number;
}

/**
 * Shared by getBriefsForBrand and getAllBriefs: given briefs that already
 * carry a shortlist_count, batch-attach completion counts across the whole
 * set in two queries — not one query per brief.
 */
async function attachProgress<T extends { id: string; shortlist_count: number }>(
  supabase: SupabaseClient<Database>,
  briefs: T[]
): Promise<(T & Omit<BriefRow, keyof Brief | 'shortlist_count'>)[]> {
  const briefIds = briefs.map((b) => b.id);
  if (briefIds.length === 0) return briefs.map((b) => withEmptyProgress(b));

  const [{ data: accepted, error: acceptedError }, { data: deliverables, error: deliverablesError }] =
    await Promise.all([
      supabase
        .from('brief_creators')
        .select('brief_id, creator_id, completed_at')
        .eq('decision', 'accepted')
        .in('brief_id', briefIds),
      supabase.from('deliverables').select('brief_id, creator_id, type, status').in('brief_id', briefIds),
    ]);
  if (acceptedError) throw acceptedError;
  if (deliverablesError) throw deliverablesError;

  const acceptedByBrief = new Map<string, { creatorId: string; completedAt: string | null }[]>();
  for (const row of accepted) {
    const list = acceptedByBrief.get(row.brief_id) ?? [];
    list.push({ creatorId: row.creator_id, completedAt: row.completed_at });
    acceptedByBrief.set(row.brief_id, list);
  }

  const deliverableIndex = new Map<string, { script?: string; video?: string }>();
  for (const d of deliverables) {
    const key = `${d.brief_id}:${d.creator_id}`;
    const entry = deliverableIndex.get(key) ?? {};
    if (d.type === 'script') entry.script = d.status;
    else entry.video = d.status;
    deliverableIndex.set(key, entry);
  }

  return briefs.map((brief) => {
    const acceptedCreators = acceptedByBrief.get(brief.id) ?? [];
    let completed = 0;
    let inReview = 0;
    let awaitingCreator = 0;

    for (const { creatorId, completedAt } of acceptedCreators) {
      // "Completed" is admin's own explicit mark now, not just a proxy
      // (video approval) — the campaign journey has real steps after that.
      if (completedAt) {
        completed += 1;
        continue;
      }
      const entry = deliverableIndex.get(`${brief.id}:${creatorId}`);
      const anyInReview =
        (entry?.script && IN_REVIEW_STATUSES.has(entry.script)) || (entry?.video && IN_REVIEW_STATUSES.has(entry.video));

      if (anyInReview) inReview += 1;
      else awaitingCreator += 1;
    }

    return {
      ...brief,
      accepted_count: acceptedCreators.length,
      completed_count: completed,
      in_review_count: inReview,
      awaiting_creator_count: awaitingCreator,
    };
  });
}

function withEmptyProgress<T extends { shortlist_count: number }>(
  brief: T
): T & Omit<BriefRow, keyof Brief | 'shortlist_count'> {
  return { ...brief, accepted_count: 0, completed_count: 0, in_review_count: 0, awaiting_creator_count: 0 };
}

export async function getBriefsForBrand(brandId: string): Promise<BriefRow[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('briefs')
    .select('*, brief_creators(count)')
    .eq('brand_id', brandId)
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
}

/** Every brief across every brand — the flat "Campaigns" list, so admin
 *  doesn't have to open each brand to see what's active where. */
export async function getAllBriefs(): Promise<BriefWithBrand[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('briefs')
    .select('*, brief_creators(count), brands(name)')
    .order('created_at', { ascending: false });
  if (error) throw error;

  const briefs = data.map((row) => {
    const { brief_creators, brands, ...brief } = row as typeof row & {
      brief_creators: { count: number }[];
      brands: { name: string } | null;
    };
    return { ...brief, shortlist_count: brief_creators[0]?.count ?? 0, brandName: brands?.name ?? '' };
  });

  return attachProgress(supabase, briefs) as Promise<BriefWithBrand[]>;
}

// Pure shapes/functions live in lib/journeyStage.ts (no server-only
// imports) and are re-exported here for every existing server-side `import
// type {...} from '@/lib/data/brief'` call site. Re-exporting the two real
// functions (deriveJourneyStage/deriveChecklist) would NOT make them safe
// for a 'use client' component to import from here — importing any real
// value from this file still pulls in this module's own server-only
// imports (createAdminClient, etc.) at bundle time. Client components must
// import those two directly from '@/lib/journeyStage' instead — see
// CreatorJourney.tsx and BrandShortlist.tsx.
export type { CreatorDeliverables, CreatorJourney, ShortlistEntry } from '@/lib/journeyStage';
export { deriveJourneyStage, deriveChecklist } from '@/lib/journeyStage';

/** Only the safe fields, at the query itself — never phone/email/city, for
 *  either the admin or the brand's own read of a shortlist. */
async function getInstagramHandlesByCreator(
  supabase: SupabaseClient<Database>,
  creatorIds: string[]
): Promise<Map<string, string>> {
  const { data, error } = await supabase
    .from('creator_social_profiles')
    .select('creator_id, platform, handle')
    .in('creator_id', creatorIds);
  if (error) throw error;

  const byCreator = new Map<string, string>();
  for (const row of data as { creator_id: string; platform: SocialPlatform; handle: string }[]) {
    if (row.platform === 'instagram') byCreator.set(row.creator_id, row.handle);
  }
  return byCreator;
}

/** Admin-only (see `includePricing`'s gate in getShortlist below, which
 *  also controls this) — a brand never has a reason to see where a creator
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

/** Admin-only (same gate as getShippingAddressByCreator above) — every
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

/** A creator's portfolio — the fallback when there's no Instagram to show,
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
 * Deliverables, keyed by which client fetches them — unlike the other
 * enrichment helpers above, this one is deliberately NOT escalated to the
 * service-role client. Whether a brand sees a `pending_admin` deliverable
 * at all is the actual business rule (admin reviews first), not an RLS gap
 * to route around — so this always queries through whichever client
 * `getShortlist` was given, admin or the brand's own RLS-bound session.
 */
async function getDeliverablesByCreator(
  authClient: SupabaseClient<Database>,
  briefId: string
): Promise<Map<string, CreatorDeliverables>> {
  const { data, error } = await authClient.from('deliverables').select('*').eq('brief_id', briefId);
  if (error) throw error;

  const byCreator = new Map<string, CreatorDeliverables>();
  for (const d of data) {
    const entry = byCreator.get(d.creator_id) ?? { script: null, video: null };
    if (d.type === 'script') entry.script = d;
    else entry.video = d;
    byCreator.set(d.creator_id, entry);
  }
  return byCreator;
}

/**
 * `authClient` (RLS-bound for a brand, admin for the admin surface) is what
 * decides which brief_creators rows the caller is allowed to see at all —
 * that's the real authorization boundary. Once that query returns a set of
 * creator_ids, fetching their display details always goes through the
 * service-role client: creators/creator_categories/creator_social_profiles
 * have no RLS policy granting a brand read access at all (only a creator
 * can read their own row), so running the enrichment queries through a
 * brand's own session silently returns nothing — not an error, just a
 * blank name. Escalating only this part is safe because the creator_ids
 * being looked up already passed the RLS-scoped authorization query above.
 *
 * `includePricing` gates `creators.rate_band` — a creator's self-declared
 * asking rate, admin-only information. `getBrief` (admin) leaves it on;
 * `getBrandDashboard` (brand) turns it off. The column is still fetched
 * from Postgres either way (a single static `.select()` string keeps
 * Supabase's typed query builder happy) — what actually keeps price out of
 * a brand session is that `rateBand` is only ever placed on the returned
 * `ShortlistEntry` when this is true, so the real value never crosses into
 * the response a brand's client components receive.
 */
async function getShortlist(
  authClient: SupabaseClient<Database>,
  briefId: string,
  includePricing = true
): Promise<ShortlistEntry[]> {
  const { data: links, error: linksError } = await authClient
    .from('brief_creators')
    .select(
      'creator_id, decision, decided_at, commercial_rate, commercial_notes, commercials_agreed_at, mou_link, mou_sent_at, mou_received_at, finalized_at, shipping_status, shipping_tracking, shipped_at, delivered_at, completed_at, payment_completed_at'
    )
    .eq('brief_id', briefId);
  if (linksError) throw linksError;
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
  ] = await Promise.all([
    admin.from('creators').select('id, full_name, content_styles, languages, rate_band').in('id', creatorIds),
    getCategoryTagsByCreator(admin, creatorIds),
    getInstagramHandlesByCreator(admin, creatorIds),
    getSampleLinksByCreator(admin, creatorIds),
    getDeliverablesByCreator(authClient, briefId),
    // Same admin-only gate as rateBand below — a brand's own dashboard read
    // (includePricing = false) never needs a creator's address or the
    // internal approvals-sent-so-far list (the brand's own Approvals tab
    // reads brief_approvals directly, scoped by its own RLS).
    includePricing ? getShippingAddressByCreator(admin, creatorIds) : Promise.resolve(new Map<string, ShippingAddress>()),
    includePricing ? getApprovalsByCreator(admin, briefId) : Promise.resolve(new Map<string, BriefApproval[]>()),
  ]);
  if (creatorsError) throw creatorsError;

  const detailsById = new Map(
    (
      creators as {
        id: string;
        full_name: string;
        content_styles: string[];
        languages: string[];
        rate_band: string | null;
      }[]
    ).map((c) => [c.id, c])
  );

  return links.map((l) => {
    const details = detailsById.get(l.creator_id);
    return {
      creatorId: l.creator_id,
      fullName: details?.full_name ?? '',
      categories: categoriesByCreator.get(l.creator_id) ?? [],
      instagramHandle: instagramByCreator.get(l.creator_id) ?? null,
      sampleLinks: sampleLinksByCreator.get(l.creator_id) ?? [],
      contentStyles: details?.content_styles ?? [],
      languages: details?.languages ?? [],
      rateBand: includePricing ? details?.rate_band ?? '' : '',
      decision: l.decision,
      decidedAt: l.decided_at,
      deliverables: deliverablesByCreator.get(l.creator_id) ?? { script: null, video: null },
      shippingAddress: shippingAddressByCreator.get(l.creator_id) ?? null,
      approvals: approvalsByCreator.get(l.creator_id) ?? [],
      journey: {
        commercialRate: l.commercial_rate,
        commercialNotes: l.commercial_notes,
        commercialsAgreedAt: l.commercials_agreed_at,
        mouLink: l.mou_link,
        mouSentAt: l.mou_sent_at,
        mouReceivedAt: l.mou_received_at,
        finalizedAt: l.finalized_at,
        shippingStatus: l.shipping_status,
        shippingTracking: l.shipping_tracking,
        shippedAt: l.shipped_at,
        deliveredAt: l.delivered_at,
        completedAt: l.completed_at,
        paymentCompletedAt: l.payment_completed_at,
      },
    };
  });
}

/** Empty array means "open to all categories" — same convention the RLS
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
  briefId: string
): Promise<{ brief: Brief; brand: Brand; shortlist: ShortlistEntry[]; targetCategoryIds: string[] } | null> {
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

  const [shortlist, targetCategoryIds] = await Promise.all([
    getShortlist(supabase, briefId),
    getBriefTargetCategoryIds(supabase, briefId),
  ]);

  return { brief, brand, shortlist, targetCategoryIds };
}

export interface AdminApplicationRow {
  id: string;
  creatorId: string;
  creatorName: string;
  message: string | null;
  status: BriefApplicationStatus;
  appliedAt: string;
  briefId: string;
  briefTitle: string;
  brandId: string;
  brandName: string;
}

/** The admin "Approvals" page's whole dataset — every pending self-serve
 *  application (migration 0025) across every brief, so admin reviews these
 *  in one place instead of having to open each brief individually. */
export async function getAllPendingApplications(): Promise<AdminApplicationRow[]> {
  const supabase = createAdminClient();

  const { data: applications, error } = await supabase
    .from('brief_applications')
    .select('id, brief_id, creator_id, message, status, applied_at')
    .eq('status', 'pending')
    .order('applied_at', { ascending: true });
  if (error) throw error;
  if (applications.length === 0) return [];

  const briefIds = [...new Set(applications.map((a) => a.brief_id))];
  const creatorIds = [...new Set(applications.map((a) => a.creator_id))];

  const [{ data: briefs, error: briefsError }, { data: creators, error: creatorsError }] = await Promise.all([
    supabase.from('briefs').select('id, title, brand_id').in('id', briefIds),
    supabase.from('creators').select('id, full_name').in('id', creatorIds),
  ]);
  if (briefsError) throw briefsError;
  if (creatorsError) throw creatorsError;

  const brandIds = [...new Set((briefs as { id: string; title: string; brand_id: string }[]).map((b) => b.brand_id))];
  const { data: brands, error: brandsError } = await supabase.from('brands').select('id, name').in('id', brandIds);
  if (brandsError) throw brandsError;

  const briefById = new Map(
    (briefs as { id: string; title: string; brand_id: string }[]).map((b) => [b.id, b])
  );
  const nameByCreatorId = new Map((creators as { id: string; full_name: string }[]).map((c) => [c.id, c.full_name]));
  const nameByBrandId = new Map((brands as { id: string; name: string }[]).map((b) => [b.id, b.name]));

  return applications.map((a) => {
    const brief = briefById.get(a.brief_id);
    return {
      id: a.id,
      briefId: a.brief_id,
      briefTitle: brief?.title ?? '',
      brandId: brief?.brand_id ?? '',
      brandName: brief ? nameByBrandId.get(brief.brand_id) ?? '' : '',
      creatorId: a.creator_id,
      creatorName: nameByCreatorId.get(a.creator_id) ?? 'Unknown',
      message: a.message,
      status: a.status,
      appliedAt: a.applied_at,
    };
  });
}

export interface BrandDashboardBrief {
  brief: Brief;
  shortlist: ShortlistEntry[];
}

/** The brand's own view: every brief they have, each with its shortlist. */
export async function getBrandDashboard(): Promise<{ brand: Brand; briefs: BrandDashboardBrief[] } | null> {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: brand, error } = await supabase.from('brands').select('*').eq('auth_user_id', user.id).maybeSingle();
  if (error) throw error;
  if (!brand) return null;

  const { data: briefRows, error: briefsError } = await supabase
    .from('briefs')
    .select('*')
    .eq('brand_id', brand.id)
    .order('created_at', { ascending: false });
  if (briefsError) throw briefsError;

  const briefs = await Promise.all(
    briefRows.map(async (brief) => ({ brief, shortlist: await getShortlist(supabase, brief.id, false) }))
  );

  return { brand, briefs };
}

export interface PendingDeliverable {
  deliverable: Deliverable;
  briefId: string;
  briefTitle: string;
  brandId: string;
  brandName: string;
  creatorId: string;
  creatorName: string;
}

/**
 * Every deliverable currently on admin's desk (`pending_admin`), across
 * every brand and brief — the "what do I need to review right now" queue.
 * One batched query per hop, same shape as `getShortlist`'s enrichment
 * helpers, not a fetch per deliverable. Carries the real `Deliverable` row
 * rather than a flattened copy, so `DeliverableReview` (built for the
 * per-brief journey) can be reused here unchanged.
 */
export async function getPendingAdminDeliverables(): Promise<PendingDeliverable[]> {
  const supabase = createAdminClient();

  const { data: deliverables, error } = await supabase
    .from('deliverables')
    .select('*')
    .eq('status', 'pending_admin')
    .order('submitted_at', { ascending: false });
  if (error) throw error;
  if (deliverables.length === 0) return [];

  const briefIds = Array.from(new Set(deliverables.map((d) => d.brief_id)));
  const creatorIds = Array.from(new Set(deliverables.map((d) => d.creator_id)));

  const [{ data: briefs, error: briefsError }, { data: creators, error: creatorsError }] = await Promise.all([
    supabase.from('briefs').select('id, title, brand_id').in('id', briefIds),
    supabase.from('creators').select('id, full_name').in('id', creatorIds),
  ]);
  if (briefsError) throw briefsError;
  if (creatorsError) throw creatorsError;

  const brandIds = Array.from(new Set(briefs.map((b) => b.brand_id)));
  const { data: brands, error: brandsError } =
    brandIds.length > 0
      ? await supabase.from('brands').select('id, name').in('id', brandIds)
      : { data: [] as { id: string; name: string }[], error: null };
  if (brandsError) throw brandsError;

  const briefById = new Map(briefs.map((b) => [b.id, b]));
  const brandById = new Map(brands.map((b) => [b.id, b]));
  const creatorById = new Map(creators.map((c) => [c.id, c]));

  return deliverables.map((d) => {
    const brief = briefById.get(d.brief_id);
    const brand = brief ? brandById.get(brief.brand_id) : undefined;
    const creator = creatorById.get(d.creator_id);
    return {
      deliverable: d,
      briefId: d.brief_id,
      briefTitle: brief?.title ?? '',
      brandId: brief?.brand_id ?? '',
      brandName: brand?.name ?? '',
      creatorId: d.creator_id,
      creatorName: creator?.full_name ?? '',
    };
  });
}

export type ActionRequiredKind = 'deliverable' | 'mou' | 'shipping';

export interface ActionRequiredItem {
  kind: ActionRequiredKind;
  briefId: string;
  briefTitle: string;
  brandId: string;
  brandName: string;
  creatorId: string;
  creatorName: string;
  detail: string;
  since: string;
  /** Only set for kind 'deliverable' — carries the real row so
   *  DeliverableReview can be reused here unchanged. */
  deliverable?: Deliverable;
}

/**
 * Everything currently needing admin's attention, across every brief — not
 * just video review. Three buckets, one shared enrichment pass: a video
 * sitting in pending_admin (script is never a review item — see the query
 * below), an MOU sent but not yet received, and a finalized creator whose
 * product hasn't shipped.
 *
 * There used to be a fourth bucket here — a shortlist decision still
 * pending on the brand — but brands no longer make that decision at all
 * (admin's own shortlist action is the whole approval now, see
 * replaceShortlist in app/actions/brief.ts), so there's nothing left to
 * nudge admin about on that front.
 */
export async function getActionRequiredItems(): Promise<ActionRequiredItem[]> {
  const supabase = createAdminClient();

  const [
    { data: pendingDeliverables, error: deliverablesError },
    { data: mouPending, error: mouError },
    { data: shippingPending, error: shippingError },
  ] = await Promise.all([
    // Video only — a script is admin-authored and shared straight to
    // `approved` by shareScript() (see app/actions/brief.ts), so it never
    // legitimately sits in pending_admin. Filtering by type here, not just
    // by status, means a script can never surface as a review item even if
    // some future/legacy write ever left one in a non-approved state.
    supabase.from('deliverables').select('*').eq('status', 'pending_admin').eq('type', 'video'),
    supabase
      .from('brief_creators')
      .select('brief_id, creator_id, mou_sent_at')
      .eq('decision', 'accepted')
      .not('mou_sent_at', 'is', null)
      .is('mou_received_at', null),
    supabase
      .from('brief_creators')
      .select('brief_id, creator_id, finalized_at')
      .eq('decision', 'accepted')
      .not('finalized_at', 'is', null)
      .eq('shipping_status', 'not_shipped'),
  ]);
  if (deliverablesError) throw deliverablesError;
  if (mouError) throw mouError;
  if (shippingError) throw shippingError;

  const briefIds = new Set<string>();
  const creatorIds = new Set<string>();
  for (const row of [...pendingDeliverables, ...mouPending, ...shippingPending]) {
    briefIds.add(row.brief_id);
    creatorIds.add(row.creator_id);
  }
  if (briefIds.size === 0) return [];

  const [{ data: briefs, error: briefsError }, { data: creators, error: creatorsError }] = await Promise.all([
    supabase.from('briefs').select('id, title, brand_id').in('id', Array.from(briefIds)),
    supabase.from('creators').select('id, full_name').in('id', Array.from(creatorIds)),
  ]);
  if (briefsError) throw briefsError;
  if (creatorsError) throw creatorsError;

  const brandIds = Array.from(new Set(briefs.map((b) => b.brand_id)));
  const { data: brands, error: brandsError } =
    brandIds.length > 0
      ? await supabase.from('brands').select('id, name').in('id', brandIds)
      : { data: [] as { id: string; name: string }[], error: null };
  if (brandsError) throw brandsError;

  const briefById = new Map(briefs.map((b) => [b.id, b]));
  const brandById = new Map(brands.map((b) => [b.id, b]));
  const creatorById = new Map(creators.map((c) => [c.id, c]));

  const context = (briefId: string, creatorId: string) => {
    const brief = briefById.get(briefId);
    const brand = brief ? brandById.get(brief.brand_id) : undefined;
    const creator = creatorById.get(creatorId);
    return {
      briefId,
      briefTitle: brief?.title ?? '',
      brandId: brief?.brand_id ?? '',
      brandName: brand?.name ?? '',
      creatorId,
      creatorName: creator?.full_name ?? '',
    };
  };

  const items: ActionRequiredItem[] = [];

  for (const d of pendingDeliverables) {
    items.push({
      kind: 'deliverable',
      ...context(d.brief_id, d.creator_id),
      detail: 'Video pending your review',
      since: d.submitted_at,
      deliverable: d,
    });
  }
  for (const row of mouPending) {
    items.push({
      kind: 'mou',
      ...context(row.brief_id, row.creator_id),
      detail: 'MOU sent, not yet marked received',
      since: row.mou_sent_at!,
    });
  }
  for (const row of shippingPending) {
    items.push({
      kind: 'shipping',
      ...context(row.brief_id, row.creator_id),
      detail: 'Finalized, product not yet shipped',
      since: row.finalized_at!,
    });
  }

  return items.sort((a, b) => a.since.localeCompare(b.since));
}
