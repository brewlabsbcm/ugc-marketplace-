import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCategoryTagsByCreator, getCreatorContact } from '@/lib/data/admin';
import { queueEmail } from '@/lib/email';
import { offerExpiredEmail } from '@/lib/emails/creator';
import { adminLink, notifyTeam } from '@/lib/notifyTeam';
import { ROUTES } from '@/lib/routes';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { paidWork, workTotal, type PaidWork } from '@/lib/pieces';
import { countSlots, type Slots } from '@/lib/slots';
import type {
  Brief,
  Campaign,
  CampaignCreator,
  CampaignStats,
  CampaignStatus,
  Deal,
  DealOffer,
  Invoice,
  OfferState,
  Payment,
} from '@/lib/types';

/**
 * Campaigns (migration 0057): brand -> campaign -> briefs -> deals. Admin
 * reads everything here through the service role; creators and brands read
 * their own parts through their own pages. Before 0057 is applied every
 * read returns `missing: true` instead of breaking the page.
 */

export const CAMPAIGNS_PER_PAGE = 10;
export const NEEDS_0057 = 'This needs migration 0057 (campaigns). Apply it in the Supabase SQL Editor first.';

export type CampaignTab = 'live' | 'requested' | 'completed' | 'all';
const TAB_STATUSES: Record<CampaignTab, CampaignStatus[]> = {
  // Paused campaigns are still running work, so they stay with the live ones.
  live: ['live', 'paused'],
  requested: ['requested'],
  completed: ['completed'],
  all: ['requested', 'live', 'paused', 'completed', 'cancelled'],
};

export interface CampaignListRow extends Campaign {
  brandName: string;
  stats: CampaignStats | null;
}

/** PostgREST filter strings can't carry commas, brackets or quotes safely. */
function cleanSearch(q: string | undefined): string {
  return (q ?? '').replace(/[,()"'\\%*]/g, ' ').trim().slice(0, 60);
}

export async function listCampaigns(opts: {
  tab: CampaignTab;
  q?: string;
  brandId?: string;
  owner?: string;
  page: number;
  /** The campaigns this person may see; null or left out means all. */
  only?: string[] | null;
}): Promise<{ rows: CampaignListRow[]; total: number; counts: Record<CampaignTab, number>; missing: boolean }> {
  const admin = createAdminClient();
  const empty = { rows: [], total: 0, counts: { live: 0, requested: 0, completed: 0, all: 0 }, missing: false };
  const q = cleanSearch(opts.q);

  let brandMatch: string[] = [];
  if (q) {
    const { data } = await admin.from('brands').select('id').ilike('name', `%${q}%`).limit(50);
    brandMatch = (data ?? []).map((b) => b.id);
  }

  const page = Math.max(1, opts.page);
  let query = admin
    .from('campaigns')
    .select('*', { count: 'exact' })
    .in('status', TAB_STATUSES[opts.tab])
    .order('created_at', { ascending: false })
    .range((page - 1) * CAMPAIGNS_PER_PAGE, page * CAMPAIGNS_PER_PAGE - 1);
  // PostgREST needs at least one value in an "in" list.
  const only = opts.only ? (opts.only.length ? opts.only : ['00000000-0000-0000-0000-000000000000']) : null;
  if (only) query = query.in('id', only);
  if (opts.brandId) query = query.eq('brand_id', opts.brandId);
  if (opts.owner) query = query.eq('owner_email', opts.owner);
  if (q) query = brandMatch.length ? query.or(`name.ilike.%${q}%,brand_id.in.(${brandMatch.join(',')})`) : query.ilike('name', `%${q}%`);

  const [{ data, count, error }, ...tabCounts] = await Promise.all([
    query,
    ...(['live', 'requested', 'completed', 'all'] as CampaignTab[]).map((t) =>
      only
        ? admin.from('campaigns').select('id', { count: 'exact', head: true }).in('status', TAB_STATUSES[t]).in('id', only)
        : admin.from('campaigns').select('id', { count: 'exact', head: true }).in('status', TAB_STATUSES[t])
    ),
  ]);
  if (error) {
    if (isMissingSchema(error)) return { ...empty, missing: true };
    throw error;
  }
  const campaigns = (data ?? []) as Campaign[];
  const [brands, stats] = await Promise.all([brandNames(campaigns.map((c) => c.brand_id)), statsFor(campaigns.map((c) => c.id))]);

  return {
    rows: campaigns.map((c) => ({ ...c, brandName: brands.get(c.brand_id) ?? 'Unknown brand', stats: stats.get(c.id) ?? null })),
    total: count ?? 0,
    counts: {
      live: tabCounts[0].count ?? 0,
      requested: tabCounts[1].count ?? 0,
      completed: tabCounts[2].count ?? 0,
      all: tabCounts[3].count ?? 0,
    },
    missing: false,
  };
}

async function brandNames(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const { data } = await createAdminClient().from('brands').select('id, name').in('id', unique);
  return new Map((data ?? []).map((b) => [b.id, b.name]));
}

async function statsFor(ids: string[]): Promise<Map<string, CampaignStats>> {
  if (!ids.length) return new Map();
  const { data, error } = await createAdminClient().from('campaign_stats').select('*').in('campaign_id', ids);
  if (error) return new Map();
  return new Map((data as CampaignStats[]).map((s) => [s.campaign_id, s]));
}

// ---------------------------------------------------------------------------
// One campaign, everything in it
// ---------------------------------------------------------------------------

export interface CreatorCard {
  id: string;
  name: string;
  city: string | null;
  instagram: string | null;
  followers: number | null;
}

/** An offer is still open only until its deadline. */
export function effectiveState(deal: Pick<Deal, 'offer_state' | 'offer_expires_at'>, now = Date.now()): OfferState {
  if ((deal.offer_state === 'offered' || deal.offer_state === 'countered') && deal.offer_expires_at && Date.parse(deal.offer_expires_at) < now) {
    return 'expired';
  }
  return deal.offer_state;
}

export interface DealView {
  deal: Deal;
  state: OfferState;
  creator: CreatorCard;
  work: PaidWork;
  /** How many pieces that is, and how many are approved. */
  pieces: number;
  /** BCN dropped them from the campaign (migration 0063): no slot, no pay from this deal. */
  dropped: boolean;
  total: number;
  approvedVideos: number;
  /** The offer waiting for an answer, if any (the latest one with no outcome). */
  open: DealOffer | null;
  history: DealOffer[];
}

export type BriefSummary = Pick<
  Brief,
  'id' | 'title' | 'content_format' | 'required_platform' | 'videos_needed' | 'statics_needed' | 'videos_wanted' | 'creators_needed' | 'deadline' | 'open_for_applications' | 'product_details' | 'shared_at' | 'brand_id' | 'review_status' | 'origin'
>;

/** A creator BCN sent to the brand for approval on a brief (and the brand's answer). */
export interface BrandReview {
  creator: CreatorCard;
  status: 'pending' | 'approved' | 'changes_requested';
  /** Why BCN suggested them, and the brand's note back. */
  details: string | null;
  brandNote: string | null;
  sentAt: string;
  respondedAt: string | null;
}

/** Someone who applied to an open brief: what they asked for, and why. */
export interface Applicant {
  applicationId: string;
  creator: CreatorCard;
  suggestedFee: number | null;
  feeReason: string | null;
  message: string | null;
  appliedAt: string;
  /** For comparing them side by side. */
  samples: string[];
  categories: string[];
}

export interface BriefMoneyRow {
  videos: number;
  content_fee_per_video: number;
  ad_rights_months: number | null;
  ad_rights_fee: number;
  posting_fee: number;
}
export interface BriefPlanRow {
  final_delivery_on: string;
  approve_creators: boolean;
  approve_scripts: boolean;
}

export interface BriefView {
  brief: BriefSummary;
  /** The three money lines of this brief (migration 0066), null until set. BCN's pages only. */
  money: BriefMoneyRow | null;
  /** The most BCN can pay one creator on this brief. Never sent to a creator or brand page. */
  maximum: number | null;
  plan: BriefPlanRow | null;
  /** The budget per creator shown in Find work (for all their work on the brief), and whether they may suggest another. */
  budget: number | null;
  negotiable: boolean;
  deals: DealView[];
  /** Creators sent to the brand for approval and not yet offered (newest answer each). */
  reviews: BrandReview[];
  /** On the brief's shortlist with no deal yet (no fee agreed). */
  shortlisted: CreatorCard[];
  /** Applied through Find work and still waiting on BCN. */
  applicants: Applicant[];
  /** Creators who have agreed to work on it. */
  agreed: number;
  slots: Slots;
  /** Accepted, on a live campaign, and nobody asked, offered or invited to apply yet: the next step is adding creators. */
  unfinished: boolean;
  placed: number;
  committed: number;
}

export interface PersonView {
  creator: CreatorCard;
  lines: { briefId: string; title: string; state: OfferState; work: PaidWork; approved: number }[];
  total: number;
  videos: number;
  approved: number;
  agreement: CampaignCreator | null;
  /** Dropped by BCN, with what is owed and whether it is paid. */
  dropped: { at: string; amount: number; reason: string | null; paidOn: string | null; reference: string | null } | null;
  invoice: Invoice | null;
  payment: Payment | null;
}

export interface CampaignDetail {
  campaign: Campaign;
  brand: { id: string; name: string };
  /** BCN's budget for creators on this campaign, when it has set one. */
  budget: number | null;
  /** Out in offers still waiting for an answer. */
  offered: number;
  stats: CampaignStats | null;
  blockers: { open_offers: number; unpaid_creators: number; unapproved_videos: number };
  briefs: BriefView[];
  people: PersonView[];
}

export async function getCreatorCards(ids: string[]): Promise<Map<string, CreatorCard>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const admin = createAdminClient();
  const [{ data: creators }, { data: socials }] = await Promise.all([
    admin.from('creators').select('id, full_name, city').in('id', unique),
    admin.from('creator_social_profiles').select('creator_id, handle, follower_count').eq('platform', 'instagram').in('creator_id', unique),
  ]);
  const ig = new Map((socials ?? []).map((s) => [s.creator_id, s]));
  return new Map(
    (creators ?? []).map((c) => [
      c.id,
      { id: c.id, name: c.full_name, city: c.city, instagram: ig.get(c.id)?.handle ?? null, followers: ig.get(c.id)?.follower_count ?? null },
    ])
  );
}

type ApplicationRow = { id: string; brief_id: string; creator_id: string; message: string | null; applied_at: string; suggested_fee?: number | null; fee_reason?: string | null };

/** Waiting applications on these briefs. Before migration 0058 there is no suggested fee: read without it. */
async function readApplications(admin: ReturnType<typeof createAdminClient>, briefIds: string[]): Promise<ApplicationRow[]> {
  const read = (columns: string) => admin.from('brief_applications').select(columns).in('brief_id', briefIds).eq('status', 'pending').order('applied_at');
  const first = await read('id, brief_id, creator_id, message, applied_at, suggested_fee, fee_reason');
  const { data, error } = first.error && isMissingSchema(first.error) ? await read('id, brief_id, creator_id, message, applied_at') : first;
  if (error) throw error;
  return (data ?? []) as unknown as ApplicationRow[];
}

export async function getCampaign(id: string): Promise<{ detail: CampaignDetail | null; missing: boolean }> {
  const admin = createAdminClient();
  const { data: campaign, error } = await admin.from('campaigns').select('*').eq('id', id).maybeSingle();
  if (error) {
    if (isMissingSchema(error)) return { detail: null, missing: true };
    throw error;
  }
  if (!campaign) return { detail: null, missing: false };

  const [{ data: brand }, { data: finance }, statsMap, { data: blockerRows }, { data: briefRows }] = await Promise.all([
    admin.from('brands').select('id, name').eq('id', campaign.brand_id).maybeSingle(),
    admin.from('campaign_finance').select('*').eq('campaign_id', id).maybeSingle(),
    statsFor([id]),
    admin.rpc('campaign_blockers', { p_campaign: id }),
    admin
      .from('briefs')
      .select('*')
      .eq('campaign_id', id)
      .order('created_at'),
  ]);
  const briefs = (briefRows ?? []) as BriefSummary[];
  const briefIds = briefs.map((b) => b.id);

  const [{ data: pricing }, { data: deals }, { data: onBriefs }, { data: offers }, { data: approved }, { data: agreements }, { data: invoices }, { data: creatorReviews }, applicationRows] =
    briefIds.length
      ? await Promise.all([
          admin.from('brief_pricing').select('brief_id, creator_pay, negotiable').in('brief_id', briefIds),
          admin.from('brief_creator_tracking').select('*').in('brief_id', briefIds),
          admin.from('brief_creators').select('brief_id, creator_id, decision').in('brief_id', briefIds),
          admin.from('deal_offers').select('*').in('brief_id', briefIds).order('created_at'),
          admin.from('deliverables').select('brief_id, creator_id').in('brief_id', briefIds).eq('type', 'video').eq('status', 'approved'),
          admin.from('campaign_creators').select('*').eq('campaign_id', id),
          admin.from('invoices').select('*').eq('campaign_id', id).neq('status', 'void').order('sent_at', { ascending: false }),
          admin.from('brief_approvals').select('brief_id, creator_id, status, details, brand_note, created_at, responded_at').in('brief_id', briefIds).eq('stage_label', 'Creator').order('created_at', { ascending: false }),
          readApplications(admin, briefIds),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }, [] as ApplicationRow[]];

  const moneyRows = await readMoneyPlan(admin, briefIds);
  const invoiceIds = (invoices ?? []).map((i) => i.id);
  const { data: payments } = invoiceIds.length ? await admin.from('payments').select('*').in('invoice_id', invoiceIds) : { data: [] };

  const dealRows = (deals ?? []) as Deal[];
  const cards = await getCreatorCards([...dealRows.map((d) => d.creator_id), ...(onBriefs ?? []).map((b) => b.creator_id), ...(creatorReviews ?? []).map((r) => r.creator_id), ...applicationRows.map((a) => a.creator_id)]);
  const approvedCount = new Map<string, number>();
  for (const a of approved ?? []) approvedCount.set(`${a.brief_id}:${a.creator_id}`, (approvedCount.get(`${a.brief_id}:${a.creator_id}`) ?? 0) + 1);
  const offersByDeal = new Map<string, DealOffer[]>();
  for (const o of (offers ?? []) as DealOffer[]) {
    const k = `${o.brief_id}:${o.creator_id}`;
    offersByDeal.set(k, [...(offersByDeal.get(k) ?? []), o]);
  }
  const price = new Map((pricing ?? []).map((p) => [p.brief_id, p]));
  const unknown = (cid: string): CreatorCard => ({ id: cid, name: 'Unknown creator', city: null, instagram: null, followers: null });

  const droppedRow = new Map((agreements ?? []).filter((a) => a.dropped_at).map((a) => [a.creator_id, a]));
  const applicantIds = [...new Set(applicationRows.map((a) => a.creator_id))];
  const [sampleRows, categoryTags] = applicantIds.length
    ? await Promise.all([admin.from('creator_sample_links').select('creator_id, url').in('creator_id', applicantIds), getCategoryTagsByCreator(admin, applicantIds)])
    : [{ data: [] as { creator_id: string; url: string }[] }, new Map<string, { label: string }[]>()];
  const briefViews: BriefView[] = briefs.map((b) => {
    const dealsHere = dealRows
      .filter((d) => d.brief_id === b.id)
      .map((deal): DealView => {
        const k = `${b.id}:${deal.creator_id}`;
        const history = offersByDeal.get(k) ?? [];
        const work = paidWork(deal);
        return {
          deal,
          state: effectiveState(deal),
          creator: cards.get(deal.creator_id) ?? unknown(deal.creator_id),
          work,
          pieces: work.videos + work.statics,
          dropped: droppedRow.has(deal.creator_id),
          total: workTotal(work),
          approvedVideos: approvedCount.get(k) ?? 0,
          open: [...history].reverse().find((o) => o.outcome === null) ?? null,
          history,
        };
      });
    const withDeal = new Set(dealsHere.map((d) => d.deal.creator_id));
    const liveDeal = new Set(dealsHere.filter((d) => ['offered', 'countered', 'accepted'].includes(d.state)).map((d) => d.deal.creator_id));
    const accepted = dealsHere.filter((d) => d.state === 'accepted' && !d.dropped);
    const openOffers = dealsHere.filter((d) => (d.state === 'offered' || d.state === 'countered') && !d.dropped);
    const seenReview = new Set<string>();
    const reviews: BrandReview[] = [];
    for (const r of creatorReviews ?? []) {
      if (r.brief_id !== b.id || seenReview.has(r.creator_id)) continue;
      seenReview.add(r.creator_id);
      if (liveDeal.has(r.creator_id)) continue;
      reviews.push({ creator: cards.get(r.creator_id) ?? unknown(r.creator_id), status: r.status, details: r.details, brandNote: r.brand_note, sentAt: r.created_at, respondedAt: r.responded_at });
    }
    const applicants = applicationRows
      .filter((a) => a.brief_id === b.id && !liveDeal.has(a.creator_id))
      .map((a) => ({ applicationId: a.id, creator: cards.get(a.creator_id) ?? unknown(a.creator_id), suggestedFee: a.suggested_fee ?? null, feeReason: a.fee_reason ?? null, message: a.message, appliedAt: a.applied_at, samples: (sampleRows.data ?? []).filter((s) => s.creator_id === a.creator_id).map((s) => s.url), categories: (categoryTags.get(a.creator_id) ?? []).map((t) => t.label) }));
    // A profile the brand is looking at, or has approved, holds a slot until it's offered. Not once there has been a deal.
    const withBrand = reviews.filter((r) => r.status !== 'changes_requested' && !withDeal.has(r.creator.id)).length;
    return {
      brief: b,
      money: moneyRows.money.get(b.id) ?? null,
      maximum: moneyRows.maximum.get(b.id) ?? null,
      plan: moneyRows.plan.get(b.id) ?? null,
      budget: price.get(b.id)?.creator_pay ?? null,
      negotiable: price.get(b.id)?.negotiable ?? true,
      deals: dealsHere,
      reviews,
      applicants,
      agreed: accepted.length,
      slots: countSlots(b.creators_needed, { agreed: accepted.length, offered: openOffers.length, withBrand }),
      unfinished: campaign.status === 'live' && b.review_status === 'approved' && !b.open_for_applications && dealsHere.length === 0 && reviews.length === 0 && applicants.length === 0,
      shortlisted: (onBriefs ?? [])
        .filter((r) => r.brief_id === b.id && r.decision !== 'rejected' && !withDeal.has(r.creator_id))
        .map((r) => cards.get(r.creator_id) ?? unknown(r.creator_id)),
      placed: accepted.reduce((s, d) => s + d.pieces, 0),
      committed: accepted.reduce((s, d) => s + d.total, 0),
    };
  });

  // One row per creator across every brief: their lines, one agreement, one invoice.
  const people = new Map<string, PersonView>();
  for (const bv of briefViews) {
    for (const d of bv.deals) {
      if (d.state === 'withdrawn' || d.state === 'declined' || d.state === 'expired') continue;
      const p = people.get(d.creator.id) ?? {
        creator: d.creator,
        lines: [],
        total: 0,
        videos: 0,
        approved: 0,
        agreement: (agreements ?? []).find((a) => a.creator_id === d.creator.id) ?? null,
        dropped: (() => {
          const r = droppedRow.get(d.creator.id);
          return r ? { at: r.dropped_at!, amount: r.settlement_amount ?? 0, reason: r.drop_reason ?? null, paidOn: r.settlement_paid_on ?? null, reference: r.settlement_reference ?? null } : null;
        })(),
        invoice: (invoices ?? []).find((i) => i.creator_id === d.creator.id && i.status !== 'returned') ?? (invoices ?? []).find((i) => i.creator_id === d.creator.id) ?? null,
        payment: null,
      };
      p.lines.push({ briefId: bv.brief.id, title: bv.brief.title, state: d.state, work: d.work, approved: Math.min(d.approvedVideos, d.pieces) });
      if (d.state === 'accepted' && !d.dropped) {
        p.total += d.total;
        p.videos += d.pieces;
        p.approved += Math.min(d.approvedVideos, d.pieces);
      }
      people.set(d.creator.id, p);
    }
  }
  for (const p of people.values()) p.payment = p.invoice ? ((payments ?? []).find((x) => x.invoice_id === p.invoice!.id) ?? null) : null;

  return {
    detail: {
      campaign,
      brand: brand ?? { id: campaign.brand_id, name: 'Unknown brand' },
      // Rows copied from a brand's old max budget (0057) were never BCN's own number.
      budget: finance && finance.updated_by !== 'migration 0057' ? finance.creator_budget : null,
      offered: briefViews.reduce((s, b) => s + b.deals.filter((d) => (d.state === 'offered' || d.state === 'countered') && !d.dropped).reduce((x, d) => x + d.total, 0), 0),
      stats: statsMap.get(id) ?? null,
      blockers: (blockerRows as CampaignDetail['blockers'][] | null)?.[0] ?? { open_offers: 0, unpaid_creators: 0, unapproved_videos: 0 },
      briefs: briefViews,
      people: [...people.values()],
    },
    missing: false,
  };
}

/** Brands for pickers (New campaign, filters). */
export async function getBrandOptions(): Promise<{ id: string; name: string }[]> {
  const { data } = await createAdminClient().from('brands').select('id, name').eq('status', 'active').order('name');
  return data ?? [];
}

export interface RosterCreator extends CreatorCard {
  rateBand: string | null;
  category: string | null;
  /** No login, no one to answer an offer: invite them first. */
  hasLogin: boolean;
}

/** Approved creators for the offer picker: who, where, Instagram, usual fee. */
export async function getRosterLite(): Promise<RosterCreator[]> {
  const admin = createAdminClient();
  const { data } = await admin.from('creators').select('id, full_name, city, rate_band, category_id, auth_user_id, email').eq('status', 'approved').is('left_at', null).order('full_name').limit(1000);
  const rows = data ?? [];
  const [cards, { data: cats }] = await Promise.all([
    getCreatorCards(rows.map((r) => r.id)),
    admin.from('categories').select('id, label'),
  ]);
  const catLabel = new Map((cats ?? []).map((c) => [c.id, c.label]));
  return rows.map((r) => ({ ...(cards.get(r.id) ?? { id: r.id, name: r.full_name, city: r.city, instagram: null, followers: null }), rateBand: r.rate_band, category: r.category_id ? (catLabel.get(r.category_id) ?? null) : null, hasLogin: Boolean(r.auth_user_id && r.email) }));
}

/** A type, not an interface: it is stored as JSON. `videos` and `fee_per_video` are the line's quantity and rate, statics too. */
export type InvoiceLine = {
  brief_id: string;
  title: string;
  format: string | null;
  videos: number;
  fee_per_video: number;
  amount: number;
};

export interface InvoiceSeller {
  legal_name?: string;
  pan_enc?: string | null;
  gstin?: string | null;
  address?: string;
  email?: string | null;
  phone?: string | null;
  bank?: string | null;
  account_last4?: string | null;
  ifsc?: string | null;
  /** Payment details were left out for this viewer. */
  hidden?: boolean;
}

/** Everything the invoice document shows. PAN is decrypted here, on the server, for BCN or the creator who owns it. */
export interface InvoiceDocumentData {
  invoice: Invoice;
  campaignName: string;
  lines: InvoiceLine[];
  seller: InvoiceSeller & { pan: string | null };
}

/** For an admin who may not see payment details (the Team role): the same invoice without PAN, GSTIN or bank. */
export function withoutPaymentDetails(doc: InvoiceDocumentData): InvoiceDocumentData {
  return { ...doc, seller: { ...doc.seller, pan: null, pan_enc: null, gstin: null, bank: null, account_last4: null, ifsc: null, hidden: true } };
}

export function toInvoiceDocument(invoice: Invoice, campaignName: string, decrypt: (v: string | null) => string | null): InvoiceDocumentData {
  const seller = (invoice.seller ?? {}) as InvoiceSeller;
  return {
    invoice,
    campaignName,
    lines: Array.isArray(invoice.lines) ? (invoice.lines as unknown as InvoiceLine[]) : [],
    seller: { ...seller, pan: seller.pan_enc ? decrypt(seller.pan_enc) : null },
  };
}

/** Money lines, hidden maximum and plan for a set of briefs. Empty before migration 0066. */
async function readMoneyPlan(admin: ReturnType<typeof createAdminClient>, briefIds: string[]) {
  const out = { money: new Map<string, BriefMoneyRow>(), maximum: new Map<string, number>(), plan: new Map<string, BriefPlanRow>() };
  if (!briefIds.length) return out;
  const [m, l, p] = await Promise.all([
    admin.from('brief_money').select('brief_id, videos, content_fee_per_video, ad_rights_months, ad_rights_fee, posting_fee').in('brief_id', briefIds),
    admin.from('brief_limits').select('brief_id, max_per_creator').in('brief_id', briefIds),
    admin.from('brief_plan').select('brief_id, final_delivery_on, approve_creators, approve_scripts').in('brief_id', briefIds),
  ]);
  for (const r of [m, l, p]) if (r.error && !isMissingSchema(r.error)) throw r.error;
  for (const r of m.data ?? []) out.money.set(r.brief_id, r);
  for (const r of l.data ?? []) out.maximum.set(r.brief_id, r.max_per_creator);
  for (const r of p.data ?? []) out.plan.set(r.brief_id, r);
  return out;
}

/**
 * Closes offers past their deadline: the deal becomes expired and its open
 * offer gets that outcome. Runs daily (/api/cron/offers) and before a
 * campaign is completed, so an offer nobody answered doesn't hold it open.
 * Returns how many deals it closed.
 */
export async function expireStaleOffers(): Promise<number> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  // A paused campaign's offers wait: their deadlines move when it resumes.
  const { data: late } = await admin.from('brief_creator_tracking').select('brief_id').in('offer_state', ['offered', 'countered']).lt('offer_expires_at', now);
  if (!late?.length) return 0;
  const { data: briefsLate } = await admin.from('briefs').select('id, campaign_id').in('id', [...new Set(late.map((l) => l.brief_id))]);
  const { data: paused } = await admin.from('campaigns').select('id').in('id', [...new Set((briefsLate ?? []).map((b) => b.campaign_id))]).eq('status', 'paused');
  const pausedCampaigns = new Set((paused ?? []).map((c) => c.id));
  const expirable = (briefsLate ?? []).filter((b) => !pausedCampaigns.has(b.campaign_id)).map((b) => b.id);
  if (!expirable.length) return 0;
  const { data, error } = await admin
    .from('brief_creator_tracking')
    .update({ offer_state: 'expired', updated_at: now, updated_by: 'system' })
    .in('offer_state', ['offered', 'countered'])
    .lt('offer_expires_at', now)
    .in('brief_id', expirable)
    .select('brief_id, creator_id');
  if (error || !data?.length) return 0;
  for (const d of data) {
    await admin.from('deal_offers').update({ outcome: 'expired', decided_at: now }).eq('brief_id', d.brief_id).eq('creator_id', d.creator_id).is('outcome', null);
  }
  // Both sides are told (the slot opens again, and it shows in the owner's To-do).
  const titles = new Map((await admin.from('briefs').select('id, title, campaign_id').in('id', [...new Set(data.map((d) => d.brief_id))])).data?.map((b) => [b.id, b]) ?? []);
  for (const d of data) {
    const brief = titles.get(d.brief_id);
    const who = await getCreatorContact(admin, d.creator_id);
    if (who?.email && brief) {
      const mail = offerExpiredEmail(who.fullName, { brief: brief.title });
      queueEmail(who.email, mail.subject, mail.html, { context: { briefId: d.brief_id, creatorId: d.creator_id } });
    }
    if (brief) {
      await notifyTeam({ title: `${who?.fullName ?? 'A creator'} did not answer the offer for ${brief.title}. It has expired and the place is open again.`, link: await adminLink(`${ROUTES.admin.campaigns}/${brief.campaign_id}`) });
    }
  }
  return data.length;
}

/**
 * Why a creator can't act on a campaign right now (accept an offer, send a
 * video), or null when they can: BCN paused it, or it has ended.
 */
export async function campaignHoldMessage(campaignId: string): Promise<string | null> {
  const { data } = await createAdminClient().from('campaigns').select('status').eq('id', campaignId).maybeSingle();
  if (!data) return null;
  if (data.status === 'paused') return 'This campaign is on hold. BCN will tell you when it carries on.';
  if (data.status === 'completed' || data.status === 'cancelled') return 'This campaign has ended.';
  return null;
}
