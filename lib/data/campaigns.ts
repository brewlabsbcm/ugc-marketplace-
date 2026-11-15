import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import type {
  Brief,
  Campaign,
  CampaignCreator,
  CampaignFinance,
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
  if (opts.brandId) query = query.eq('brand_id', opts.brandId);
  if (opts.owner) query = query.eq('owner_email', opts.owner);
  if (q) query = brandMatch.length ? query.or(`name.ilike.%${q}%,brand_id.in.(${brandMatch.join(',')})`) : query.ilike('name', `%${q}%`);

  const [{ data, count, error }, ...tabCounts] = await Promise.all([
    query,
    ...(['live', 'requested', 'completed', 'all'] as CampaignTab[]).map((t) =>
      admin.from('campaigns').select('id', { count: 'exact', head: true }).in('status', TAB_STATUSES[t])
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
  videos: number;
  feePerVideo: number;
  total: number;
  approvedVideos: number;
  /** The offer waiting for an answer, if any (the latest one with no outcome). */
  open: DealOffer | null;
  history: DealOffer[];
}

export type BriefSummary = Pick<
  Brief,
  'id' | 'title' | 'content_format' | 'required_platform' | 'videos_needed' | 'videos_wanted' | 'deadline' | 'open_for_applications' | 'product_details' | 'shared_at' | 'brand_id' | 'review_status' | 'origin'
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

export interface BriefView {
  brief: BriefSummary;
  /** BCN's starting fee per video, and whether creators may suggest another. */
  feePerVideo: number | null;
  negotiable: boolean;
  deals: DealView[];
  /** Creators sent to the brand for approval and not yet offered (newest answer each). */
  reviews: BrandReview[];
  /** On the brief's shortlist with no deal yet (no fee agreed). */
  shortlisted: CreatorCard[];
  placed: number;
  committed: number;
}

export interface PersonView {
  creator: CreatorCard;
  lines: { briefId: string; title: string; state: OfferState; videos: number; feePerVideo: number; approved: number }[];
  total: number;
  videos: number;
  approved: number;
  agreement: CampaignCreator | null;
  invoice: Invoice | null;
  payment: Payment | null;
}

export interface CampaignDetail {
  campaign: Campaign;
  brand: { id: string; name: string };
  finance: CampaignFinance | null;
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
      .select('id, title, content_format, required_platform, videos_needed, videos_wanted, deadline, open_for_applications, product_details, shared_at, brand_id, review_status, origin')
      .eq('campaign_id', id)
      .order('created_at'),
  ]);
  const briefs = (briefRows ?? []) as BriefSummary[];
  const briefIds = briefs.map((b) => b.id);

  const [{ data: pricing }, { data: deals }, { data: onBriefs }, { data: offers }, { data: approved }, { data: agreements }, { data: invoices }, { data: creatorReviews }] =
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
        ])
      : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }, { data: [] }];

  const invoiceIds = (invoices ?? []).map((i) => i.id);
  const { data: payments } = invoiceIds.length ? await admin.from('payments').select('*').in('invoice_id', invoiceIds) : { data: [] };

  const dealRows = (deals ?? []) as Deal[];
  const cards = await getCreatorCards([...dealRows.map((d) => d.creator_id), ...(onBriefs ?? []).map((b) => b.creator_id), ...(creatorReviews ?? []).map((r) => r.creator_id)]);
  const approvedCount = new Map<string, number>();
  for (const a of approved ?? []) approvedCount.set(`${a.brief_id}:${a.creator_id}`, (approvedCount.get(`${a.brief_id}:${a.creator_id}`) ?? 0) + 1);
  const offersByDeal = new Map<string, DealOffer[]>();
  for (const o of (offers ?? []) as DealOffer[]) {
    const k = `${o.brief_id}:${o.creator_id}`;
    offersByDeal.set(k, [...(offersByDeal.get(k) ?? []), o]);
  }
  const price = new Map((pricing ?? []).map((p) => [p.brief_id, p]));
  const unknown = (cid: string): CreatorCard => ({ id: cid, name: 'Unknown creator', city: null, instagram: null, followers: null });

  const briefViews: BriefView[] = briefs.map((b) => {
    const dealsHere = dealRows
      .filter((d) => d.brief_id === b.id)
      .map((deal): DealView => {
        const k = `${b.id}:${deal.creator_id}`;
        const history = offersByDeal.get(k) ?? [];
        const videos = deal.videos ?? b.videos_needed ?? 1;
        const fee = deal.rate_per_video ?? 0;
        return {
          deal,
          state: effectiveState(deal),
          creator: cards.get(deal.creator_id) ?? unknown(deal.creator_id),
          videos,
          feePerVideo: fee,
          total: videos * fee,
          approvedVideos: approvedCount.get(k) ?? 0,
          open: [...history].reverse().find((o) => o.outcome === null) ?? null,
          history,
        };
      });
    const withDeal = new Set(dealsHere.map((d) => d.deal.creator_id));
    const liveDeal = new Set(dealsHere.filter((d) => ['offered', 'countered', 'accepted'].includes(d.state)).map((d) => d.deal.creator_id));
    const accepted = dealsHere.filter((d) => d.state === 'accepted');
    const seenReview = new Set<string>();
    const reviews: BrandReview[] = [];
    for (const r of creatorReviews ?? []) {
      if (r.brief_id !== b.id || seenReview.has(r.creator_id)) continue;
      seenReview.add(r.creator_id);
      if (liveDeal.has(r.creator_id)) continue;
      reviews.push({ creator: cards.get(r.creator_id) ?? unknown(r.creator_id), status: r.status, details: r.details, brandNote: r.brand_note, sentAt: r.created_at, respondedAt: r.responded_at });
    }
    return {
      brief: b,
      feePerVideo: price.get(b.id)?.creator_pay ?? null,
      negotiable: price.get(b.id)?.negotiable ?? true,
      deals: dealsHere,
      reviews,
      shortlisted: (onBriefs ?? [])
        .filter((r) => r.brief_id === b.id && r.decision !== 'rejected' && !withDeal.has(r.creator_id))
        .map((r) => cards.get(r.creator_id) ?? unknown(r.creator_id)),
      placed: accepted.reduce((s, d) => s + d.videos, 0),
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
        invoice: (invoices ?? []).find((i) => i.creator_id === d.creator.id && i.status !== 'returned') ?? (invoices ?? []).find((i) => i.creator_id === d.creator.id) ?? null,
        payment: null,
      };
      p.lines.push({ briefId: bv.brief.id, title: bv.brief.title, state: d.state, videos: d.videos, feePerVideo: d.feePerVideo, approved: Math.min(d.approvedVideos, d.videos) });
      if (d.state === 'accepted') {
        p.total += d.total;
        p.videos += d.videos;
        p.approved += Math.min(d.approvedVideos, d.videos);
      }
      people.set(d.creator.id, p);
    }
  }
  for (const p of people.values()) p.payment = p.invoice ? ((payments ?? []).find((x) => x.invoice_id === p.invoice!.id) ?? null) : null;

  return {
    detail: {
      campaign,
      brand: brand ?? { id: campaign.brand_id, name: 'Unknown brand' },
      finance: finance ?? null,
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

/** One agreement row per creator per campaign, made when they first agree.
 *  Server-only on purpose: never export this from a 'use server' file. */
export async function ensureCampaignCreator(campaignId: string, creatorId: string) {
  await createAdminClient().from('campaign_creators').upsert({ campaign_id: campaignId, creator_id: creatorId }, { onConflict: 'campaign_id,creator_id', ignoreDuplicates: true });
}

/**
 * A deal was accepted (by the creator, or by BCN taking their fee): put the
 * creator on the brief. The scripts-and-videos journey (My work, the brief
 * page, the agreement, the brand's Creators tab) works off
 * brief_creators.decision, and agreeing the fee is the old "commercials
 * agreed" step. Then make sure they have the campaign's agreement row.
 */
export async function placeOnBrief(briefId: string, campaignId: string, creatorId: string) {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data: link } = await admin.from('brief_creators').select('decided_at, commercials_agreed_at').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle();
  await admin
    .from('brief_creators')
    .upsert(
      { brief_id: briefId, creator_id: creatorId, decision: 'accepted', decided_at: link?.decided_at ?? now, commercials_agreed_at: link?.commercials_agreed_at ?? now },
      { onConflict: 'brief_id,creator_id' }
    );
  await ensureCampaignCreator(campaignId, creatorId);
}

/** Approved creators for the offer picker: who, where, Instagram, usual fee. */
export async function getRosterLite(): Promise<(CreatorCard & { rateBand: string | null; category: string | null })[]> {
  const admin = createAdminClient();
  const { data } = await admin.from('creators').select('id, full_name, city, rate_band, category_id').eq('status', 'approved').is('left_at', null).order('full_name').limit(1000);
  const rows = data ?? [];
  const [cards, { data: cats }] = await Promise.all([
    getCreatorCards(rows.map((r) => r.id)),
    admin.from('categories').select('id, label'),
  ]);
  const catLabel = new Map((cats ?? []).map((c) => [c.id, c.label]));
  return rows.map((r) => ({ ...(cards.get(r.id) ?? { id: r.id, name: r.full_name, city: r.city, instagram: null, followers: null }), rateBand: r.rate_band, category: r.category_id ? (catLabel.get(r.category_id) ?? null) : null }));
}

export interface InvoiceLine {
  brief_id: string;
  title: string;
  format: string | null;
  videos: number;
  fee_per_video: number;
  amount: number;
}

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
}

/** Everything the invoice document shows. PAN is decrypted here, on the server, for BCN or the creator who owns it. */
export interface InvoiceDocumentData {
  invoice: Invoice;
  campaignName: string;
  lines: InvoiceLine[];
  seller: InvoiceSeller & { pan: string | null };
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

/** For Payments: every invoice, newest first, filtered by state and period. */
export async function listInvoices(opts: { states: Invoice['status'][]; from?: string; to?: string; brandId?: string; campaignId?: string; q?: string; page: number; perPage?: number }) {
  const admin = createAdminClient();
  const per = opts.perPage ?? 10;
  let query = admin
    .from('invoices')
    .select('*', { count: 'exact' })
    .in('status', opts.states)
    .order('sent_at', { ascending: false })
    .range((opts.page - 1) * per, opts.page * per - 1);
  if (opts.from) query = query.gte('sent_at', opts.from);
  if (opts.to) query = query.lt('sent_at', opts.to);
  if (opts.campaignId) query = query.eq('campaign_id', opts.campaignId);
  if (opts.brandId) {
    const { data: cs } = await admin.from('campaigns').select('id').eq('brand_id', opts.brandId);
    query = query.in('campaign_id', (cs ?? []).map((c) => c.id).concat('00000000-0000-0000-0000-000000000000'));
  }
  const q = cleanSearch(opts.q);
  if (q) {
    const { data: cr } = await admin.from('creators').select('id').ilike('full_name', `%${q}%`).limit(50);
    const ids = (cr ?? []).map((c) => c.id);
    query = ids.length ? query.or(`number.ilike.%${q}%,creator_id.in.(${ids.join(',')})`) : query.ilike('number', `%${q}%`);
  }
  const { data, count, error } = await query;
  if (error) return { rows: [] as Invoice[], total: 0, missing: isMissingSchema(error) };
  return { rows: (data ?? []) as Invoice[], total: count ?? 0, missing: false };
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
