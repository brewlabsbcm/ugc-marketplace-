import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { effectiveState, toInvoiceDocument, type InvoiceDocumentData } from '@/lib/data/campaigns';
import { decryptPayoutValue, readablePayout } from '@/lib/payoutCrypto';
import { invoiceLines } from '@/lib/invoiceLines';
import { paidWork, workTotal, type PaidWork } from '@/lib/pieces';
import type { DealOffer, Invoice, OfferState, Payment } from '@/lib/types';
import { readyToInvoiceEmail } from '@/lib/emails/creator';
import { queueEmail } from '@/lib/email';
import { getCreatorContact } from '@/lib/data/admin';

/**
 * A creator's own offers and invoices (migration 0057). Deals and offers are
 * BCN-only tables, so these reads use the service role, always filtered to
 * the creator id the caller has already resolved from the session
 * (getApprovedCreator). Never pass an id that came from the browser.
 */

export interface MyOffer {
  briefId: string;
  briefTitle: string;
  brief: string;
  campaignName: string;
  brandName: string;
  formats: string[];
  platforms: string[];
  deadline: string | null;
  product: string | null;
  state: OfferState;
  work: PaidWork;
  expiresAt: string | null;
  final: boolean;
  negotiable: boolean;
  history: DealOffer[];
}

/** How many offers are waiting on this creator's answer (the menu badge). One cheap query. */
export async function countWaitingOffers(creatorId: string): Promise<number> {
  const { data, error } = await createAdminClient().from('brief_creator_tracking').select('offer_state, offer_expires_at').eq('creator_id', creatorId).eq('offer_state', 'offered');
  if (error) return 0;
  const now = Date.now();
  return (data ?? []).filter((d) => !d.offer_expires_at || Date.parse(d.offer_expires_at) > now).length;
}

export async function getMyOffers(creatorId: string): Promise<{ offers: MyOffer[]; missing: boolean }> {
  const admin = createAdminClient();
  const { data: deals, error } = await admin.from('brief_creator_tracking').select('*').eq('creator_id', creatorId).in('offer_state', ['offered', 'countered']);
  if (error) return { offers: [], missing: isMissingSchema(error) };
  if (!deals?.length) return { offers: [], missing: false };
  const briefIds = deals.map((d) => d.brief_id);
  const [{ data: briefs }, { data: offers }, { data: pricing }] = await Promise.all([
    admin.from('briefs').select('id, title, message, content_format, required_platform, deadline, product_details, brand_id, campaign_id').in('id', briefIds),
    admin.from('deal_offers').select('*').eq('creator_id', creatorId).in('brief_id', briefIds).order('created_at'),
    admin.from('brief_pricing').select('brief_id, negotiable').in('brief_id', briefIds),
  ]);
  const [{ data: brands }, { data: campaigns }] = await Promise.all([
    admin.from('brands').select('id, name').in('id', [...new Set((briefs ?? []).map((b) => b.brand_id))]),
    admin.from('campaigns').select('id, name').in('id', [...new Set((briefs ?? []).map((b) => b.campaign_id))]),
  ]);
  return {
    missing: false,
    offers: deals
      .map((d): MyOffer | null => {
        const b = (briefs ?? []).find((x) => x.id === d.brief_id);
        if (!b) return null;
        return {
          briefId: b.id,
          briefTitle: b.title,
          brief: b.message,
          campaignName: (campaigns ?? []).find((c) => c.id === b.campaign_id)?.name ?? b.title,
          brandName: (brands ?? []).find((x) => x.id === b.brand_id)?.name ?? 'A brand',
          formats: b.content_format ?? [],
          platforms: b.required_platform ?? [],
          deadline: b.deadline,
          product: b.product_details,
          state: effectiveState(d),
          work: paidWork(d),
          expiresAt: d.offer_expires_at,
          final: d.offer_final,
          negotiable: (pricing ?? []).find((p) => p.brief_id === b.id)?.negotiable ?? true,
          history: (offers ?? []).filter((o) => o.brief_id === b.id),
        };
      })
      .filter((o): o is MyOffer => o !== null && o.state !== 'expired'),
  };
}

export interface MyCampaignMoney {
  campaignId: string;
  campaignName: string;
  brandName: string;
  lines: { briefId: string; title: string; work: PaidWork; pieces: number; approved: number }[];
  total: number;
  agreementSigned: boolean;
  agreementSent: boolean;
  /** live, paused (on hold), completed or cancelled. */
  campaignStatus: string;
  invoice: Invoice | null;
  payment: Payment | null;
  canInvoice: boolean;
  /** BCN ended their work on it (migration 0063): what they are owed, and whether it is paid. */
  ended: { amount: number; paidOn: string | null; reference: string | null } | null;
  /** A ready-to-send invoice, built from today's details (only when nothing live exists). */
  draft: InvoiceDocumentData | null;
  sent: InvoiceDocumentData | null;
}

export interface MyDetailsCheck {
  legalName: boolean;
  pan: boolean;
  address: boolean;
  bank: boolean;
}

/** Every campaign the creator has agreed work on, with its invoice and what's still missing. */
export async function getMyCampaignMoney(creator: { id: string; full_name: string; email: string | null; phone: string | null }): Promise<{ campaigns: MyCampaignMoney[]; details: MyDetailsCheck; nextNumber: string; missing: boolean }> {
  const admin = createAdminClient();
  const { data: deals, error } = await admin.from('brief_creator_tracking').select('*').eq('creator_id', creator.id).eq('offer_state', 'accepted');
  const noDetails = { legalName: false, pan: false, address: false, bank: false };
  if (error) return { campaigns: [], details: noDetails, nextNumber: '', missing: isMissingSchema(error) };

  const { data: payoutRow } = await admin.from('creator_payout_details').select('*').eq('creator_id', creator.id).maybeSingle();
  const payout = readablePayout(payoutRow);
  const details: MyDetailsCheck = {
    legalName: Boolean(payout?.legal_name),
    pan: Boolean(payout?.pan_number),
    address: Boolean(payout?.billing_address_line1 && payout?.billing_city && payout?.billing_pincode),
    bank: Boolean(payout?.account_number && payout?.ifsc),
  };

  const { data: allInvoices } = await admin.from('invoices').select('*').eq('creator_id', creator.id).neq('status', 'void').order('sent_at', { ascending: false });
  const nextNumber = suggestNumber(creator.full_name, (allInvoices ?? []).map((i) => i.number));
  if (!deals?.length) return { campaigns: [], details, nextNumber, missing: false };

  const briefIds = deals.map((d) => d.brief_id);
  const [{ data: briefs }, { data: approved }] = await Promise.all([
    admin.from('briefs').select('id, title, content_format, campaign_id, brand_id').in('id', briefIds),
    admin.from('deliverables').select('brief_id').eq('creator_id', creator.id).in('brief_id', briefIds).eq('type', 'video').eq('status', 'approved'),
  ]);
  const campaignIds = [...new Set((briefs ?? []).map((b) => b.campaign_id))];
  const [{ data: campaigns }, { data: brands }, { data: agreements }, { data: payments }] = await Promise.all([
    admin.from('campaigns').select('id, name, brand_id, status').in('id', campaignIds),
    admin.from('brands').select('id, name').in('id', [...new Set((briefs ?? []).map((b) => b.brand_id))]),
    admin.from('campaign_creators').select('*').eq('creator_id', creator.id).in('campaign_id', campaignIds),
    admin.from('payments').select('*').in('invoice_id', (allInvoices ?? []).map((i) => i.id).concat('00000000-0000-0000-0000-000000000000')),
  ]);
  const readyIds = new Set<string>();
  await Promise.all(
    campaignIds.map(async (cid) => {
      const { data } = await admin.rpc('creator_can_invoice', { p_campaign: cid, p_creator: creator.id });
      if (data) readyIds.add(cid);
    })
  );

  const seller = {
    legal_name: payout?.legal_name ?? creator.full_name,
    pan: payout?.pan_number ?? null,
    gstin: payout?.gst_registered ? payout.gstin : null,
    address: [payout?.billing_address_line1, payout?.billing_address_line2, payout?.billing_city, payout?.billing_state, payout?.billing_pincode].filter(Boolean).join(', '),
    email: creator.email,
    phone: creator.phone,
    bank: payout?.bank_name ?? null,
    account_last4: payout?.account_number ? String(payout.account_number).slice(-4) : null,
    ifsc: payout?.ifsc ?? null,
  };

  const result = campaignIds.map((cid): MyCampaignMoney => {
    const c = (campaigns ?? []).find((x) => x.id === cid);
    const lines = (briefs ?? [])
      .filter((b) => b.campaign_id === cid)
      .map((b) => {
        const d = deals.find((x) => x.brief_id === b.id)!;
        const work = paidWork(d);
        return { briefId: b.id, title: b.title, work, pieces: work.videos + work.statics, approved: (approved ?? []).filter((a) => a.brief_id === b.id).length };
      });
    const total = lines.reduce((s, l) => s + workTotal(l.work), 0);
    const billed = (briefs ?? []).filter((b) => b.campaign_id === cid).flatMap((b) => invoiceLines(deals.find((x) => x.brief_id === b.id)!, b));
    const row = (agreements ?? []).find((a) => a.campaign_id === cid);
    const ended = row?.dropped_at ? { amount: row.settlement_amount ?? 0, paidOn: row.settlement_paid_on ?? null, reference: row.settlement_reference ?? null } : null;
    const invoices = (allInvoices ?? []).filter((i) => i.campaign_id === cid);
    const live = invoices.find((i) => i.status !== 'returned') ?? null;
    const latest = live ?? invoices[0] ?? null;
    const gstRate = payout?.gst_registered ? 18 : 0;
    const gst = Math.round((total * gstRate) / 100);
    const draftInvoice = {
      id: 'draft',
      campaign_id: cid,
      creator_id: creator.id,
      number: nextNumber,
      issued_on: new Date().toISOString().slice(0, 10),
      lines: billed,
      subtotal: total,
      gst_rate: gstRate,
      gst_amount: gst,
      total: total + gst,
      seller: {},
      status: 'sent',
      return_reason: null,
      legacy_file: null,
      pdf_path: null,
      sent_at: new Date().toISOString(),
      decided_at: null,
      decided_by: null,
      created_at: new Date().toISOString(),
    } as Invoice;
    return {
      campaignId: cid,
      campaignName: c?.name ?? 'Campaign',
      brandName: (brands ?? []).find((b) => b.id === c?.brand_id)?.name ?? '',
      lines,
      total,
      campaignStatus: c?.status ?? 'live',
      agreementSigned: Boolean((agreements ?? []).find((a) => a.campaign_id === cid)?.signed_at),
      agreementSent: Boolean((agreements ?? []).find((a) => a.campaign_id === cid)?.agreement_sent_at),
      invoice: latest,
      payment: latest ? ((payments ?? []).find((p) => p.invoice_id === latest.id) ?? null) : null,
      canInvoice: readyIds.has(cid) && !ended,
      ended,
      draft: live ? null : { invoice: draftInvoice, campaignName: c?.name ?? 'Campaign', lines: billed, seller },
      sent: latest && !latest.legacy_file ? toInvoiceDocument(latest, c?.name ?? 'Campaign', (v) => (v ? String(decryptPayoutValue(v)) : null)) : null,
    };
  });
  return { campaigns: result, details, nextNumber, missing: false };
}

/** The next number in the creator's own series: MA-014 -> MA-015, else their initials and 001. */
export function suggestNumber(fullName: string, used: string[]): string {
  // Numbers carried over from before platform invoices (BEFORE-...) aren't the creator's own series.
  const last = used.find((n) => !n.startsWith('BEFORE-') && /\d+$/.test(n));
  if (last) {
    const m = last.match(/^(.*?)(\d+)$/)!;
    return m[1] + String(Number(m[2]) + 1).padStart(m[2].length, '0');
  }
  const initials = fullName.replace(/[^A-Za-z ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'INV';
  return `${initials}-001`;
}

/**
 * Called after one of a creator's videos is approved: if that was the last
 * video they owe on the campaign (every accepted deal fully approved), email
 * them that they can invoice, or what details to add first. Sends nothing
 * when they already have an invoice for it. Quiet on any error: the
 * approval itself has already happened.
 */
export async function notifyIfReadyToInvoice(briefId: string, creatorId: string): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: brief } = await admin.from('briefs').select('campaign_id').eq('id', briefId).maybeSingle();
    if (!brief?.campaign_id) return;
    const campaignId = brief.campaign_id;
    const [{ data: campaignBriefs }, { data: existing }] = await Promise.all([
      admin.from('briefs').select('id').eq('campaign_id', campaignId),
      admin.from('invoices').select('id').eq('campaign_id', campaignId).eq('creator_id', creatorId).neq('status', 'void').limit(1),
    ]);
    if (existing?.length) return;
    const { data: own } = await admin.from('campaign_creators').select('dropped_at').eq('campaign_id', campaignId).eq('creator_id', creatorId).maybeSingle();
    if (own?.dropped_at) return;
    const ids = (campaignBriefs ?? []).map((b) => b.id);
    const [{ data: deals }, { data: approved }] = await Promise.all([
      admin.from('brief_creator_tracking').select('*').eq('creator_id', creatorId).eq('offer_state', 'accepted').in('brief_id', ids),
      admin.from('deliverables').select('brief_id').eq('creator_id', creatorId).in('brief_id', ids).eq('type', 'video').eq('status', 'approved'),
    ]);
    if (!deals?.length) return;
    const pieces = (d: (typeof deals)[number]) => paidWork(d).videos + paidWork(d).statics;
    const allApproved = deals.every((d) => (approved ?? []).filter((a) => a.brief_id === d.brief_id).length >= pieces(d));
    if (!allApproved) return;
    const total = deals.reduce((s, d) => s + workTotal(paidWork(d)), 0);
    const [{ data: campaign }, { data: canInvoice }, contact] = await Promise.all([
      admin.from('campaigns').select('name').eq('id', campaignId).maybeSingle(),
      admin.rpc('creator_can_invoice', { p_campaign: campaignId, p_creator: creatorId }),
      getCreatorContact(admin, creatorId),
    ]);
    if (!contact?.email) return;
    const { subject, html } = readyToInvoiceEmail(contact.fullName, campaign?.name ?? 'your campaign', total, Boolean(canInvoice));
    queueEmail(contact.email, subject, html, { context: { briefId, creatorId } });
  } catch (err) {
    console.error('[ready-to-invoice] could not check:', err instanceof Error ? err.message : err);
  }
}
