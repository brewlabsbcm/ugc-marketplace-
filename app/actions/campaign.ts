'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { getCreatorContact } from '@/lib/data/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { NEEDS_0057, placeOnBrief, expireStaleOffers } from '@/lib/data/campaigns';
import { queueEmail } from '@/lib/email';
import { offerEmail, offerAnsweredEmail, invoiceReturnedEmail, invoicePaidEmail } from '@/lib/emails/creator';
import { logBriefEvent } from '@/lib/activity';
import { answerCounterSchema, campaignSchema, paymentSchema, returnInvoiceSchema, sendOffersSchema, type AnswerCounterInput, type CampaignInput } from '@/lib/schemas/campaign';
import { ROUTES } from '@/lib/routes';
import type { ActionResult } from '@/app/actions/auth';

/**
 * BCN's side of campaigns (migration 0057): create and complete campaigns,
 * send offers and answer counter-offers, send back or pay invoices. Every
 * write goes through the service role; the database's own rules (no
 * invoice before the work is approved, no completed campaign with anyone
 * unpaid) still apply and their messages are passed on as they are.
 */

const ANSWER_HOURS = 48;
const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const shortDate = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

function revalidateCampaign(campaignId: string) {
  revalidatePath(ROUTES.admin.campaigns);
  revalidatePath(`${ROUTES.admin.campaigns}/${campaignId}`);
  revalidatePath(ROUTES.admin.payments);
}

/** A database rule's own sentence ("Can't complete yet. ..."), else a fallback. */
function ruleMessage(error: { code?: string; message?: string }, fallback: string): string {
  return error.code === '23514' && error.message ? error.message : fallback;
}

export async function createCampaign(input: CampaignInput): Promise<ActionResult & { campaignId?: string }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = campaignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const v = parsed.data;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('campaigns')
    .insert({
      brand_id: v.brandId,
      name: v.name,
      status: 'live',
      owner_email: v.ownerEmail ?? session.email,
      starts_on: v.startsOn ?? null,
      due_on: v.dueOn ?? null,
      created_by: session.email,
    })
    .select('id')
    .single();
  if (error || !data) return { ok: false, message: isMissingSchema(error) ? NEEDS_0057 : 'Could not create the campaign.' };

  if (v.creatorBudget !== null || v.brandFee !== null) {
    await admin.from('campaign_finance').upsert({ campaign_id: data.id, creator_budget: v.creatorBudget, brand_fee: v.brandFee, updated_by: session.email });
  }
  revalidateCampaign(data.id);
  return { ok: true, message: 'Campaign created. Add its first brief.', campaignId: data.id };
}

export async function updateCampaign(campaignId: string, input: CampaignInput): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = campaignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const v = parsed.data;

  const admin = createAdminClient();
  const { error } = await admin
    .from('campaigns')
    .update({ name: v.name, owner_email: v.ownerEmail ?? null, starts_on: v.startsOn ?? null, due_on: v.dueOn ?? null })
    .eq('id', campaignId);
  if (error) return { ok: false, message: 'Could not save the campaign.' };
  await admin.from('campaign_finance').upsert({ campaign_id: campaignId, creator_budget: v.creatorBudget, brand_fee: v.brandFee, updated_by: session.email, updated_at: new Date().toISOString() });
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Changes saved.' };
}

/** A brand's request made live by BCN. */
export async function makeCampaignLive(campaignId: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const { error } = await createAdminClient().from('campaigns').update({ status: 'live', owner_email: session.email }).eq('id', campaignId).eq('status', 'requested');
  if (error) return { ok: false, message: 'Could not make it live.' };
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Campaign is live. The brand can see it.' };
}

export async function completeCampaign(campaignId: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  // An offer nobody answered in time shouldn't hold the campaign open.
  await expireStaleOffers();
  const { error } = await createAdminClient().from('campaigns').update({ status: 'completed' }).eq('id', campaignId);
  if (error) return { ok: false, message: ruleMessage(error, 'Could not complete the campaign.') };
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Campaign completed.' };
}

// ---------------------------------------------------------------------------
// Offers
// ---------------------------------------------------------------------------

/**
 * BCN picks: each creator gets their own offer (videos x fee), with a
 * deadline to answer. Puts them on the brief if they aren't already. A
 * creator who has already agreed on this brief is skipped, not re-offered.
 */
export async function sendOffers(input: { briefId: string; offers: { creatorId: string; videos: number; feePerVideo: number }[]; hours?: number }): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = sendOffersSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { briefId, offers, hours } = parsed.data;

  const admin = createAdminClient();
  const { data: brief } = await admin.from('briefs').select('id, title, brand_id, campaign_id').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'Brief not found.' };
  const [{ data: brand }, { data: campaign }, { data: pricing }, { data: existing }, { data: creators }] = await Promise.all([
    admin.from('brands').select('name').eq('id', brief.brand_id).maybeSingle(),
    admin.from('campaigns').select('id, status').eq('id', brief.campaign_id).maybeSingle(),
    admin.from('brief_pricing').select('negotiable').eq('brief_id', briefId).maybeSingle(),
    admin.from('brief_creator_tracking').select('creator_id, offer_state').eq('brief_id', briefId),
    admin.from('creators').select('id, full_name, email, status').in('id', offers.map((o) => o.creatorId)),
  ]);
  if (!campaign) return { ok: false, message: NEEDS_0057 };
  if (campaign.status !== 'live') return { ok: false, message: 'Offers can only go out on a live campaign.' };

  const agreed = new Set((existing ?? []).filter((d) => d.offer_state === 'accepted').map((d) => d.creator_id));
  const people = new Map((creators ?? []).map((c) => [c.id, c]));
  const expires = hoursFromNow(hours);
  let sent = 0;
  const skipped: string[] = [];

  for (const o of offers) {
    const c = people.get(o.creatorId);
    if (!c || c.status !== 'approved') continue;
    if (agreed.has(o.creatorId)) {
      skipped.push(c.full_name);
      continue;
    }
    await admin.from('brief_creators').upsert({ brief_id: briefId, creator_id: o.creatorId }, { onConflict: 'brief_id,creator_id', ignoreDuplicates: true });
    const { error } = await admin.from('brief_creator_tracking').upsert(
      {
        brief_id: briefId,
        creator_id: o.creatorId,
        videos: o.videos,
        rate_per_video: o.feePerVideo,
        offer_state: 'offered',
        offer_final: false,
        offer_sent_at: new Date().toISOString(),
        offer_expires_at: expires,
        accepted_at: null,
        updated_by: session.email,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'brief_id,creator_id' }
    );
    if (error) return { ok: false, message: isMissingSchema(error) ? NEEDS_0057 : `Could not send the offer to ${c.full_name}.` };
    await admin.from('deal_offers').update({ outcome: 'superseded', decided_at: new Date().toISOString() }).eq('brief_id', briefId).eq('creator_id', o.creatorId).is('outcome', null);
    await admin.from('deal_offers').insert({ brief_id: briefId, creator_id: o.creatorId, from_party: 'bcn', videos: o.videos, fee_per_video: o.feePerVideo, created_by: session.email });
    if (c.email) {
      const mail = offerEmail(c.full_name, { brand: brand?.name ?? 'A brand', brief: brief.title, videos: o.videos, feePerVideo: o.feePerVideo, answerBy: shortDate(expires), negotiable: pricing?.negotiable ?? true });
      queueEmail(c.email, mail.subject, mail.html, { context: { briefId, creatorId: o.creatorId } });
    }
    await logBriefEvent({ briefId, creatorId: o.creatorId, actor: session.email, summary: `Offered ${c.full_name} ${o.videos} × ₹${o.feePerVideo.toLocaleString('en-IN')}` });
    sent++;
  }

  revalidateCampaign(campaign.id);
  const note = skipped.length ? ` Already agreed, so not re-offered: ${skipped.join(', ')}.` : '';
  return sent ? { ok: true, message: `${sent} offer${sent === 1 ? '' : 's'} sent. They have ${hours} hours to answer.${note}` } : { ok: false, message: `No offers sent.${note}` };
}

/**
 * BCN's answer to a creator's suggested fee: accept it, counter (optionally
 * as final), keep the first offer as final, or withdraw.
 */
export async function answerCounter(briefId: string, creatorId: string, input: AnswerCounterInput): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = answerCounterSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const a = parsed.data;

  const admin = createAdminClient();
  const [{ data: deal }, { data: offers }, { data: brief }] = await Promise.all([
    admin.from('brief_creator_tracking').select('*').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle(),
    admin.from('deal_offers').select('*').eq('brief_id', briefId).eq('creator_id', creatorId).order('created_at'),
    admin.from('briefs').select('title, campaign_id').eq('id', briefId).maybeSingle(),
  ]);
  if (!deal || !brief) return { ok: false, message: 'That offer is no longer there.' };
  const history = offers ?? [];
  const open = [...history].reverse().find((o) => o.outcome === null);
  const lastBcn = [...history].reverse().find((o) => o.from_party === 'bcn');
  if (a.kind !== 'withdraw' && (deal.offer_state !== 'countered' || !open || open.from_party !== 'creator')) {
    return { ok: false, message: 'There is no suggested fee waiting for an answer.' };
  }

  const now = new Date().toISOString();
  const videos = open?.videos ?? deal.videos ?? 1;
  let fee = deal.rate_per_video ?? 0;
  let final = false;
  let outcome: 'accepted' | 'countered' | 'kept' | 'withdrawn';

  if (a.kind === 'accept') {
    fee = open!.fee_per_video;
    await admin.from('deal_offers').update({ outcome: 'accepted', decided_at: now }).eq('id', open!.id);
    await admin.from('brief_creator_tracking').update({ offer_state: 'accepted', rate_per_video: fee, videos, accepted_at: now, updated_by: session.email, updated_at: now }).eq('brief_id', briefId).eq('creator_id', creatorId);
    await placeOnBrief(briefId, brief.campaign_id, creatorId);
    outcome = 'accepted';
  } else if (a.kind === 'withdraw') {
    if (open) await admin.from('deal_offers').update({ outcome: 'withdrawn', decided_at: now }).eq('id', open.id);
    await admin.from('brief_creator_tracking').update({ offer_state: 'withdrawn', updated_by: session.email, updated_at: now }).eq('brief_id', briefId).eq('creator_id', creatorId);
    outcome = 'withdrawn';
  } else {
    fee = a.kind === 'counter' ? a.feePerVideo : (lastBcn?.fee_per_video ?? fee);
    final = a.kind === 'keep' ? true : a.final;
    await admin.from('deal_offers').update({ outcome: 'countered', decided_at: now }).eq('id', open!.id);
    await admin.from('deal_offers').insert({
      brief_id: briefId,
      creator_id: creatorId,
      from_party: 'bcn',
      videos,
      fee_per_video: fee,
      reason: a.kind === 'counter' ? (a.note ?? null) : null,
      is_final: final,
      created_by: session.email,
    });
    await admin
      .from('brief_creator_tracking')
      .update({ offer_state: 'offered', offer_final: final, rate_per_video: fee, videos, offer_sent_at: now, offer_expires_at: hoursFromNow(ANSWER_HOURS), updated_by: session.email, updated_at: now })
      .eq('brief_id', briefId)
      .eq('creator_id', creatorId);
    outcome = a.kind === 'keep' ? 'kept' : 'countered';
  }

  const contact = await getCreatorContact(admin, creatorId);
  if (contact?.email) {
    const mail = offerAnsweredEmail(contact.fullName, { brief: brief.title, outcome, videos, feePerVideo: fee, final });
    queueEmail(contact.email, mail.subject, mail.html, { context: { briefId, creatorId } });
  }
  await logBriefEvent({ briefId, creatorId, actor: session.email, summary: { accepted: 'Accepted their fee', countered: `Countered at ₹${fee.toLocaleString('en-IN')} a video${final ? ', final' : ''}`, kept: 'Kept the first offer as final', withdrawn: 'Withdrew the offer' }[outcome] });
  revalidateCampaign(brief.campaign_id);
  return { ok: true, message: { accepted: 'Fee agreed. Their agreement is next.', countered: final ? 'Final offer sent. They can accept or decline.' : 'Counter-offer sent.', kept: 'First offer kept as final. They can accept or decline.', withdrawn: 'Offer withdrawn. They have been told.' }[outcome] };
}


// ---------------------------------------------------------------------------
// Invoices and payments
// ---------------------------------------------------------------------------

export async function returnInvoice(input: { invoiceId: string; reason: string }): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = returnInvoiceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();
  const { data: inv, error } = await admin
    .from('invoices')
    .update({ status: 'returned', return_reason: parsed.data.reason, decided_at: new Date().toISOString(), decided_by: session.email })
    .eq('id', parsed.data.invoiceId)
    .in('status', ['sent', 'approved'])
    .select('campaign_id, creator_id')
    .maybeSingle();
  if (error || !inv) return { ok: false, message: 'Could not send it back. It may already be paid.' };

  const [{ data: campaign }, contact] = await Promise.all([admin.from('campaigns').select('name').eq('id', inv.campaign_id).maybeSingle(), getCreatorContact(admin, inv.creator_id)]);
  if (contact?.email) {
    const mail = invoiceReturnedEmail(contact.fullName, campaign?.name ?? 'your campaign', parsed.data.reason);
    queueEmail(contact.email, mail.subject, mail.html, { context: { creatorId: inv.creator_id } });
  }
  revalidateCampaign(inv.campaign_id);
  return { ok: true, message: 'Invoice sent back. They see your reason and can send a corrected one.' };
}

/** Paid by bank transfer, recorded with the date and UTR. The database marks the invoice paid. */
export async function recordPayment(input: { invoiceId: string; paidOn: string; reference: string }): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();
  const { data: inv } = await admin.from('invoices').select('id, total, number, campaign_id, creator_id, status').eq('id', parsed.data.invoiceId).maybeSingle();
  if (!inv) return { ok: false, message: 'Invoice not found.' };

  const { error } = await admin.from('payments').insert({
    invoice_id: inv.id,
    amount: inv.total,
    method: 'bank_transfer',
    reference: parsed.data.reference.replace(/\s+/g, ' '),
    paid_on: parsed.data.paidOn,
    recorded_by: session.email,
  });
  if (error) return { ok: false, message: ruleMessage(error, error.code === '23505' ? 'This invoice is already paid.' : 'Could not record the payment.') };

  // The per-brief screens still read payment_completed_at: mark it on every
  // brief of this campaign the creator worked on, so both say "paid".
  const { data: briefsHere } = await admin.from('briefs').select('id').eq('campaign_id', inv.campaign_id);
  if (briefsHere?.length) {
    await admin
      .from('brief_creators')
      .update({ payment_completed_at: new Date().toISOString() })
      .eq('creator_id', inv.creator_id)
      .in('brief_id', briefsHere.map((b) => b.id))
      .is('payment_completed_at', null);
  }

  const [{ data: campaign }, contact] = await Promise.all([admin.from('campaigns').select('name').eq('id', inv.campaign_id).maybeSingle(), getCreatorContact(admin, inv.creator_id)]);
  if (contact?.email) {
    const mail = invoicePaidEmail(contact.fullName, { campaign: campaign?.name ?? 'your campaign', number: inv.number, amount: inv.total, paidOn: parsed.data.paidOn, reference: parsed.data.reference });
    queueEmail(contact.email, mail.subject, mail.html, { context: { creatorId: inv.creator_id } });
  }
  revalidateCampaign(inv.campaign_id);
  return { ok: true, message: `Marked as paid. ${contact?.fullName ?? 'The creator'} gets an email with the UTR.` };
}
