'use server';

import { failed } from '@/lib/health/events';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getApprovedCreator } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { campaignHoldMessage, effectiveState } from '@/lib/data/campaigns';
import { invoiceLines } from '@/lib/invoiceLines';
import { lineColumns, offerWork, workSum, workTotal } from '@/lib/pieces';
import { exceedsMaximum } from '@/lib/domain/money';
import { getMaximum } from '@/lib/data/briefLimits';
import { logBriefEvent } from '@/lib/activity';
import { notifyTeam, adminLink } from '@/lib/notifyTeam';
import { suggestFeeSchema, invoiceNumberSchema } from '@/lib/schemas/campaign';
import { readablePayout, encryptPayoutValue, PayoutKeyError, PAYOUT_NOT_READY_MESSAGE } from '@/lib/payoutCrypto';
import { ROUTES } from '@/lib/routes';
import type { ActionResult } from '@/app/actions/auth';

/**
 * The creator's side of offers and invoices (migration 0057). Deals and
 * offers are BCN-only tables, so each action first checks who is signed in
 * and then reads and writes only that creator's own rows.
 */

const ANSWER_HOURS = 48;
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

async function myDeal(briefId: string, creatorId: string) {
  const admin = createAdminClient();
  const [{ data: deal }, { data: offers }, { data: brief }] = await Promise.all([
    admin.from('brief_creator_tracking').select('*').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle(),
    admin.from('deal_offers').select('*').eq('brief_id', briefId).eq('creator_id', creatorId).order('created_at'),
    admin.from('briefs').select('title, campaign_id').eq('id', briefId).maybeSingle(),
  ]);
  const history = offers ?? [];
  const open = [...history].reverse().find((o) => o.outcome === null) ?? null;
  return { admin, deal, open, history, brief };
}

function refresh() {
  revalidatePath(ROUTES.creator.dashboard);
  revalidatePath(ROUTES.creator.offers);
  revalidatePath(ROUTES.creator.briefs);
  revalidatePath(ROUTES.admin.campaigns);
}

export async function acceptOffer(briefId: string): Promise<ActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };
  const { admin, deal, open, history, brief } = await myDeal(briefId, creator.id);
  const state = deal ? effectiveState(deal) : null;
  // Normally BCN's offer is the open one. While the creator's own suggested
  // fee waits on BCN, they can take it back and accept BCN's last offer.
  const bcnOffer =
    state === 'offered' && open?.from_party === 'bcn'
      ? open
      : state === 'countered' && open?.from_party === 'creator'
        ? ([...history].reverse().find((o) => o.from_party === 'bcn') ?? null)
        : null;
  if (!deal || !brief || !bcnOffer) return { ok: false, message: 'This offer is no longer open.' };
  const held = await campaignHoldMessage(brief.campaign_id);
  if (held) return { ok: false, message: held };

  // One all-or-nothing step: the offer, the deal, being on the brief, the agreement row.
  const { error: acceptError } = await admin.rpc('accept_deal', {
    p_brief: briefId,
    p_creator: creator.id,
    p_offer: bcnOffer.id,
    p_withdraw: open && open.id !== bcnOffer.id ? open.id : null,
    p_actor: creator.full_name,
  });
  if (acceptError) return { ok: false, message: acceptError.code === '23514' ? acceptError.message : 'We couldn’t save that. Nothing changed; refresh and try again.' };
  await logBriefEvent({ briefId, creatorId: creator.id, actor: creator.full_name, summary: `${creator.full_name} accepted ${inr(workTotal(offerWork(bcnOffer)))}` });
  await notifyTeam({ title: `${creator.full_name} accepted the offer for ${brief.title}`, fields: [['Fee', workSum(offerWork(bcnOffer))]], link: await adminLink(`${ROUTES.admin.campaigns}/${brief.campaign_id}`) });
  refresh();
  return { ok: true, message: 'Offer accepted. Your campaign agreement is next.' };
}

export async function declineOffer(briefId: string): Promise<ActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };
  const { admin, deal, open, brief } = await myDeal(briefId, creator.id);
  if (!deal || !brief || !['offered', 'countered'].includes(effectiveState(deal))) return { ok: false, message: 'This offer is no longer open.' };
  const now = new Date().toISOString();
  const { data: closed, error: closeError } = await admin
    .from('brief_creator_tracking')
    .update({ offer_state: 'declined', updated_at: now, updated_by: creator.full_name })
    .eq('brief_id', briefId)
    .eq('creator_id', creator.id)
    .in('offer_state', ['offered', 'countered'])
    .select('creator_id');
  if (closeError || !closed?.length) return { ok: false, message: 'This offer is no longer open.' };
  if (open) await admin.from('deal_offers').update({ outcome: 'declined', decided_at: now }).eq('id', open.id);
  await logBriefEvent({ briefId, creatorId: creator.id, actor: creator.full_name, summary: `${creator.full_name} declined the offer` });
  await notifyTeam({ title: `${creator.full_name} declined the offer for ${brief.title}`, link: await adminLink(`${ROUTES.admin.campaigns}/${brief.campaign_id}`) });
  refresh();
  return { ok: true, message: 'Offer declined. Thanks for letting us know.' };
}

/** A different fee with a reason, on a negotiable brief, unless BCN's offer is final. */
export async function suggestFee(input: { briefId: string; feePerVideo?: number | string; feePerStatic?: number | string; reason: string }): Promise<ActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };
  const parsed = suggestFeeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { briefId, feePerVideo, feePerStatic, reason } = parsed.data;

  const { admin, deal, open, history, brief } = await myDeal(briefId, creator.id);
  if (!deal || !brief || effectiveState(deal) !== 'offered' || !open || open.from_party !== 'bcn') return { ok: false, message: 'This offer is no longer open.' };
  // One ask per job, whatever BCN answered with (docs/BCN_PROTOTYPE_PROMPT.md, Money).
  if (history.some((o) => o.from_party === 'creator' && o.outcome !== 'withdrawn' && o.outcome !== 'superseded')) return { ok: false, message: 'You have already asked once. Accept this offer or decline it.' };
  const held = await campaignHoldMessage(brief.campaign_id);
  if (held) return { ok: false, message: held };
  if (deal.offer_final || open.is_final) return { ok: false, message: 'This is BCN’s final offer: accept or decline.' };
  const { data: pricing } = await admin.from('brief_pricing').select('negotiable').eq('brief_id', briefId).maybeSingle();
  if (pricing && !pricing.negotiable) return { ok: false, message: 'This brief has a fixed fee: accept or decline.' };

  const offered = offerWork(open);
  const asked = { ...offered, feePerVideo, feePerStatic };
  if (asked.videos > 0 && feePerVideo < 1) return { ok: false, message: 'Set your fee per video.' };
  if (asked.statics > 0 && feePerStatic < 1) return { ok: false, message: 'Set your fee per static.' };
  if (workTotal(asked) === workTotal(offered)) return { ok: false, message: 'That is what BCN offered. Accept it, or suggest a different fee.' };

  const now = new Date().toISOString();
  // The deal moves first, and only if it is still BCN's open offer: BCN may have withdrawn it a moment ago.
  const { data: moved, error: moveError } = await admin
    .from('brief_creator_tracking')
    .update({ offer_state: 'countered', offer_expires_at: new Date(Date.now() + ANSWER_HOURS * 3_600_000).toISOString(), updated_at: now, updated_by: creator.full_name })
    .eq('brief_id', briefId)
    .eq('creator_id', creator.id)
    .eq('offer_state', 'offered')
    .select('creator_id');
  if (moveError || !moved?.length) return { ok: false, message: 'This offer is no longer open.' };
  await admin.from('deal_offers').update({ outcome: 'countered', decided_at: now }).eq('id', open.id);
  const { error } = await admin.from('deal_offers').insert({
    brief_id: briefId,
    creator_id: creator.id,
    from_party: 'creator',
    videos: asked.videos,
    fee_per_video: feePerVideo,
    statics: asked.statics,
    fee_per_static: asked.statics ? feePerStatic : 0,
    ...lineColumns(asked),
    reason,
    created_by: creator.full_name,
  });
  if (error) {
    // Put BCN's offer back as it was, so the creator can try again.
    await admin.from('brief_creator_tracking').update({ offer_state: 'offered', offer_expires_at: deal.offer_expires_at }).eq('brief_id', briefId).eq('creator_id', creator.id);
    await admin.from('deal_offers').update({ outcome: null, decided_at: null }).eq('id', open.id);
    return failed('offer', 'We couldn’t send your fee. Try again.', error);
  }
  const above = exceedsMaximum(workTotal(asked), await getMaximum(admin, briefId));
  await logBriefEvent({ briefId, creatorId: creator.id, actor: creator.full_name, summary: `${creator.full_name} asked for ${workSum(asked)}${above ? ' (above the maximum)' : ''}` });
  await notifyTeam({
    title: `${creator.full_name} suggested a different fee for ${brief.title}${above ? ' (above your maximum)' : ''}`,
    fields: [['Offered', workSum(offered)], ['Asks', workSum(asked)]],
    quote: reason,
    link: await adminLink(`${ROUTES.admin.campaigns}/${brief.campaign_id}`),
  });
  refresh();
  return { ok: true, message: 'Fee sent to BCN. They answer within 48 hours, by email.' };
}

// ---------------------------------------------------------------------------
// The invoice, made from the creator's saved details and accepted deals
// ---------------------------------------------------------------------------

export async function sendInvoice(input: { campaignId: string; number: string }): Promise<ActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };
  const number = invoiceNumberSchema.safeParse(input.number);
  if (!number.success) return { ok: false, message: number.error.issues[0].message };

  const admin = createAdminClient();
  const [{ data: campaign }, { data: briefs }, { data: payoutRow }] = await Promise.all([
    admin.from('campaigns').select('id, name').eq('id', input.campaignId).maybeSingle(),
    admin.from('briefs').select('id, title, content_format').eq('campaign_id', input.campaignId),
    admin.from('creator_payout_details').select('*').eq('creator_id', creator.id).maybeSingle(),
  ]);
  if (!campaign) return { ok: false, message: 'Campaign not found.' };
  const briefIds = (briefs ?? []).map((b) => b.id);
  const { data: deals } = briefIds.length
    ? await admin.from('brief_creator_tracking').select('*').in('brief_id', briefIds).eq('creator_id', creator.id).eq('offer_state', 'accepted')
    : { data: [] };
  if (!deals?.length) return { ok: false, message: 'You have no agreed work on this campaign.' };

  const payout = readablePayout(payoutRow);
  const lines = deals.flatMap((d) => {
    const b = (briefs ?? []).find((x) => x.id === d.brief_id);
    return invoiceLines(d, { id: d.brief_id, title: b?.title ?? 'Brief', content_format: b?.content_format ?? null });
  });
  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const gstRate = payout?.gst_registered ? 18 : 0;
  const gstAmount = Math.round((subtotal * gstRate) / 100);
  const account = payout?.account_number ?? '';
  let panEnc: string | null = null;
  try {
    panEnc = payout?.pan_number ? encryptPayoutValue(payout.pan_number) : null;
  } catch (e) {
    if (e instanceof PayoutKeyError) return { ok: false, message: PAYOUT_NOT_READY_MESSAGE };
    throw e;
  }

  const { error } = await admin.from('invoices').insert({
    campaign_id: campaign.id,
    creator_id: creator.id,
    number: number.data,
    lines,
    subtotal,
    gst_rate: gstRate,
    gst_amount: gstAmount,
    total: subtotal + gstAmount,
    seller: {
      legal_name: payout?.legal_name ?? creator.full_name,
      // PAN is printed on the invoice, so it's kept, encrypted like the original.
      pan_enc: panEnc,
      gstin: payout?.gst_registered ? payout.gstin : null,
      address: [payout?.billing_address_line1, payout?.billing_address_line2, payout?.billing_city, payout?.billing_state, payout?.billing_pincode].filter(Boolean).join(', '),
      email: creator.email,
      phone: creator.phone,
      bank: payout?.bank_name ?? null,
      account_last4: account ? account.slice(-4) : null,
      ifsc: payout?.ifsc ?? null,
    },
  });
  if (error) {
    if (error.code === '23514') return { ok: false, message: 'Not ready yet: all your work must be approved, your agreement signed, and your PAN, billing address and bank account saved.' };
    if (error.code === '23505') return { ok: false, message: error.message.includes('number') ? 'You’ve used that invoice number before. Use the next one in your series.' : 'You’ve already sent an invoice for this campaign.' };
    return { ok: false, message: 'We couldn’t send your invoice. Try again.' };
  }
  await notifyTeam({ title: `${creator.full_name} sent an invoice for ${campaign.name}`, fields: [['Amount', inr(subtotal + gstAmount)], ['Number', number.data]], link: await adminLink(ROUTES.admin.payments) });
  revalidatePath(ROUTES.creator.invoices);
  revalidatePath(ROUTES.creator.earnings);
  revalidatePath(ROUTES.admin.payments);
  return { ok: true, message: `Invoice ${number.data} sent for ${inr(subtotal + gstAmount)}. BCN pays within 15 days.` };
}
