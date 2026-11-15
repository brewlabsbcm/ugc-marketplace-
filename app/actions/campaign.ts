'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { getCreatorContact } from '@/lib/data/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { NEEDS_0057, placeOnBrief, expireStaleOffers } from '@/lib/data/campaigns';
import { queueEmail } from '@/lib/email';
import { offerEmail, offerAnsweredEmail, invoiceReturnedEmail, invoicePaidEmail, campaignPausedEmail, campaignResumedEmail } from '@/lib/emails/creator';
import { brandCreatorApprovalEmail } from '@/lib/emails/brand';
import { z } from 'zod';
import { deadlineProblem } from '@/lib/dates';
import { logBriefEvent } from '@/lib/activity';
import { answerCounterSchema, campaignSchema, paymentSchema, returnInvoiceSchema, sendOffersSchema, type AnswerCounterInput, type CampaignInput } from '@/lib/schemas/campaign';
import { toRupees } from '@/lib/schemas/money';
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
/** The stage label of a creator sent to the brand for approval (a brief_approvals row). */
const CREATOR_STAGE = 'Creator';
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
  const late = deadlineProblem(v.dueOn, 'Videos needed by');
  if (late) return { ok: false, message: late };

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

  if (v.budget !== null) {
    await admin.from('campaign_finance').upsert({ campaign_id: data.id, creator_budget: v.budget, updated_by: session.email });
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
  // A past date is fine if it's the one it already had.
  const { data: before } = await admin.from('campaigns').select('due_on').eq('id', campaignId).maybeSingle();
  const late = deadlineProblem(v.dueOn, 'Videos needed by', before?.due_on);
  if (late) return { ok: false, message: late };
  const { error } = await admin
    .from('campaigns')
    .update({ name: v.name, owner_email: v.ownerEmail ?? null, starts_on: v.startsOn ?? null, due_on: v.dueOn ?? null })
    .eq('id', campaignId);
  if (error) return { ok: false, message: 'Could not save the campaign.' };
  await admin.from('campaign_finance').upsert({ campaign_id: campaignId, creator_budget: v.budget, updated_by: session.email, updated_at: new Date().toISOString() });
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

/** Where a campaign stands, and whom to tell: creators with agreed work or an open offer on it. */
async function campaignWithPeople(campaignId: string) {
  const admin = createAdminClient();
  const { data: campaign } = await admin.from('campaigns').select('id, name, status, paused_at').eq('id', campaignId).maybeSingle();
  if (!campaign) return null;
  const { data: briefs } = await admin.from('briefs').select('id').eq('campaign_id', campaignId);
  const briefIds = (briefs ?? []).map((x) => x.id);
  const { data: deals } = briefIds.length ? await admin.from('brief_creator_tracking').select('brief_id, creator_id, offer_state, offer_expires_at').in('brief_id', briefIds) : { data: [] };
  return { admin, campaign, briefIds, deals: deals ?? [] };
}

async function tellCreators(admin: ReturnType<typeof createAdminClient>, creatorIds: string[], build: (name: string) => { subject: string; html: string }) {
  for (const id of [...new Set(creatorIds)]) {
    const contact = await getCreatorContact(admin, id);
    if (!contact?.email) continue;
    const mail = build(contact.fullName);
    queueEmail(contact.email, mail.subject, mail.html, { context: { creatorId: id } });
  }
}

/**
 * Completing is only possible on a live campaign where a creator actually
 * agreed to work, every video is approved and everyone is paid. The database
 * enforces the same, so no other path can skip it; this gives the reasons.
 */
export async function completeCampaign(campaignId: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  // An offer nobody answered in time shouldn't hold the campaign open.
  await expireStaleOffers();
  const found = await campaignWithPeople(campaignId);
  if (!found) return { ok: false, message: 'That campaign no longer exists.' };
  const { admin, campaign, deals } = found;
  if (campaign.status === 'completed') return { ok: false, message: 'This campaign is already completed.' };
  if (campaign.status === 'paused') return { ok: false, message: 'This campaign is paused. Resume it before completing.' };
  if (campaign.status !== 'live') return { ok: false, message: 'Only a live campaign can be completed.' };
  if (!deals.some((d) => d.offer_state === 'accepted')) return { ok: false, message: 'Nothing to complete: no creator has agreed to any work on this campaign yet.' };

  const { data: blockers } = await admin.rpc('campaign_blockers', { p_campaign: campaignId });
  const b = blockers?.[0];
  if (b && (b.open_offers > 0 || b.unapproved_videos > 0 || b.unpaid_creators > 0)) {
    const parts = [
      b.open_offers ? `${b.open_offers} offer${b.open_offers === 1 ? '' : 's'} still open` : null,
      b.unapproved_videos ? `${b.unapproved_videos} video${b.unapproved_videos === 1 ? '' : 's'} not approved` : null,
      b.unpaid_creators ? `${b.unpaid_creators} creator${b.unpaid_creators === 1 ? '' : 's'} not paid` : null,
    ].filter(Boolean);
    return { ok: false, message: `Can't complete yet: ${parts.join(', ')}.` };
  }

  const { error } = await admin.from('campaigns').update({ status: 'completed' }).eq('id', campaignId);
  if (error) return { ok: false, message: ruleMessage(error, 'Could not complete the campaign.') };
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Campaign completed.' };
}

const pauseSchema = z.object({ campaignId: z.string().uuid(), reason: z.string().trim().max(300, 'Keep the reason under 300 characters.').optional() });

/** Put a live campaign on hold: no new offers, creators can't accept or send videos, offer deadlines wait. */
export async function pauseCampaign(campaignId: string, reason?: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = pauseSchema.safeParse({ campaignId, reason });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const found = await campaignWithPeople(campaignId);
  if (!found) return { ok: false, message: 'That campaign no longer exists.' };
  if (found.campaign.status !== 'live') return { ok: false, message: found.campaign.status === 'paused' ? 'It is already paused.' : 'Only a live campaign can be paused.' };

  const { error } = await found.admin.from('campaigns').update({ status: 'paused', pause_reason: parsed.data.reason || null }).eq('id', campaignId);
  if (error) return { ok: false, message: ruleMessage(error, 'Could not pause the campaign.') };
  await tellCreators(found.admin, found.deals.filter((d) => ['accepted', 'offered', 'countered'].includes(d.offer_state)).map((d) => d.creator_id), (n) => campaignPausedEmail(n, found.campaign.name));
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Campaign paused. Creators on it are told to hold off.' };
}

/** Carry on: open offers get back the time the campaign was on hold. */
export async function resumeCampaign(campaignId: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const found = await campaignWithPeople(campaignId);
  if (!found) return { ok: false, message: 'That campaign no longer exists.' };
  if (found.campaign.status !== 'paused') return { ok: false, message: 'This campaign is not paused.' };

  const heldMs = found.campaign.paused_at ? Math.max(0, Date.now() - new Date(found.campaign.paused_at).getTime()) : 0;
  const { error } = await found.admin.from('campaigns').update({ status: 'live' }).eq('id', campaignId);
  if (error) return { ok: false, message: ruleMessage(error, 'Could not resume the campaign.') };
  for (const d of found.deals.filter((x) => ['offered', 'countered'].includes(x.offer_state) && x.offer_expires_at)) {
    await found.admin
      .from('brief_creator_tracking')
      .update({ offer_expires_at: new Date(new Date(d.offer_expires_at!).getTime() + heldMs).toISOString() })
      .eq('brief_id', d.brief_id)
      .eq('creator_id', d.creator_id);
  }
  await tellCreators(found.admin, found.deals.filter((d) => ['accepted', 'offered', 'countered'].includes(d.offer_state)).map((d) => d.creator_id), (n) => campaignResumedEmail(n, found.campaign.name));
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Campaign is live again.' };
}

/** A completed campaign opened again, for work that turned up after it was closed. */
export async function reopenCampaign(campaignId: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const found = await campaignWithPeople(campaignId);
  if (!found) return { ok: false, message: 'That campaign no longer exists.' };
  if (found.campaign.status !== 'completed') return { ok: false, message: 'Only a completed campaign can be reopened.' };
  const { error } = await found.admin.from('campaigns').update({ status: 'live' }).eq('id', campaignId);
  if (error) return { ok: false, message: ruleMessage(error, 'Could not reopen the campaign.') };
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Campaign reopened.' };
}

/**
 * Close a campaign that never got going (made by mistake, or the brand
 * dropped it). Refused once any creator has agreed to work or invoiced:
 * pause or complete it then. Open offers are withdrawn and creators told.
 */
export async function cancelCampaign(campaignId: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const found = await campaignWithPeople(campaignId);
  if (!found) return { ok: false, message: 'That campaign no longer exists.' };
  if (found.campaign.status === 'cancelled') return { ok: false, message: 'It is already cancelled.' };
  if (found.campaign.status === 'completed') return { ok: false, message: 'A completed campaign can’t be cancelled.' };
  if (found.deals.some((d) => d.offer_state === 'accepted')) return { ok: false, message: 'Creators have agreed to work on this campaign. Pause it, or complete it once the work is done.' };

  const open = found.deals.filter((d) => ['offered', 'countered'].includes(d.offer_state));
  const now = new Date().toISOString();
  const { error } = await found.admin.from('campaigns').update({ status: 'cancelled' }).eq('id', campaignId);
  if (error) return { ok: false, message: ruleMessage(error, 'Could not cancel the campaign.') };
  // Only after the campaign itself was allowed to close: withdraw what was still open.
  for (const d of open) {
    await found.admin.from('brief_creator_tracking').update({ offer_state: 'withdrawn', updated_at: now, updated_by: session.email }).eq('brief_id', d.brief_id).eq('creator_id', d.creator_id);
    await found.admin.from('deal_offers').update({ outcome: 'withdrawn', decided_at: now }).eq('brief_id', d.brief_id).eq('creator_id', d.creator_id).is('outcome', null);
  }
  await tellCreators(found.admin, open.map((d) => d.creator_id), (n) => offerAnsweredEmail(n, { brief: found.campaign.name, outcome: 'withdrawn', videos: 0, feePerVideo: 0, final: false }));
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Campaign cancelled.' };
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
  const { data: brief } = await admin.from('briefs').select('id, title, brand_id, campaign_id, review_status').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'Brief not found.' };
  // A brief a brand asked for is BCN's to accept first, from the brief's own page.
  if (brief.review_status !== 'approved') return { ok: false, message: 'Accept this brief first. The brand asked for it, so it needs your yes before creators are chosen.' };
  const [{ data: brand }, { data: campaign }, { data: pricing }, { data: existing }, { data: creators }] = await Promise.all([
    admin.from('brands').select('name').eq('id', brief.brand_id).maybeSingle(),
    admin.from('campaigns').select('id, status').eq('id', brief.campaign_id).maybeSingle(),
    admin.from('brief_pricing').select('negotiable').eq('brief_id', briefId).maybeSingle(),
    admin.from('brief_creator_tracking').select('creator_id, offer_state').eq('brief_id', briefId),
    admin.from('creators').select('id, full_name, email, status, auth_user_id').in('id', offers.map((o) => o.creatorId)),
  ]);
  if (!campaign) return { ok: false, message: NEEDS_0057 };
  if (campaign.status !== 'live') return { ok: false, message: 'Offers can only go out on a live campaign.' };

  const agreed = new Set((existing ?? []).filter((d) => d.offer_state === 'accepted').map((d) => d.creator_id));
  // Creators BCN sent to the brand for approval: no offer while the brand hasn't said yes.
  const { data: reviews } = await admin
    .from('brief_approvals')
    .select('creator_id, status, created_at')
    .eq('brief_id', briefId)
    .eq('stage_label', CREATOR_STAGE)
    .in('creator_id', offers.map((o) => o.creatorId))
    .order('created_at', { ascending: false });
  const latestReview = new Map<string, string>();
  for (const r of reviews ?? []) if (!latestReview.has(r.creator_id)) latestReview.set(r.creator_id, r.status);
  const people = new Map((creators ?? []).map((c) => [c.id, c]));
  const expires = hoursFromNow(hours);
  let sent = 0;
  const skipped: string[] = [];
  const held: string[] = [];

  for (const o of offers) {
    const c = people.get(o.creatorId);
    if (!c || c.status !== 'approved') continue;
    // Offers are answered in the creator's portal and by email: no login, nobody to answer.
    if (!c.auth_user_id || !c.email) {
      held.push(`${c.full_name} (no login yet: invite them first)`);
      continue;
    }
    if (agreed.has(o.creatorId)) {
      skipped.push(c.full_name);
      continue;
    }
    const review = latestReview.get(o.creatorId);
    if (review === 'pending' || review === 'changes_requested') {
      held.push(`${c.full_name} (${review === 'pending' ? 'waiting for the brand' : 'the brand declined'})`);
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
  const note =
    (skipped.length ? ` Already agreed, so not re-offered: ${skipped.join(', ')}.` : '') +
    (held.length ? ` Not offered yet: ${held.join(', ')}.` : '');
  return sent ? { ok: true, message: `${sent} offer${sent === 1 ? '' : 's'} sent. They have ${hours} hours to answer.${note}` } : { ok: false, message: `No offers sent.${note}` };
}

const askBrandSchema = z.object({
  briefId: z.string().uuid(),
  creatorIds: z.array(z.string().uuid()).min(1, 'Pick at least one creator.').max(30, 'Ask about up to 30 creators at a time.'),
  note: z.string().trim().max(500, 'Keep the note under 500 characters.').optional(),
});

/**
 * BCN's choice, when picking creators for a brief: send their profiles to the
 * brand for approval first, instead of offering straight away. The brand
 * approves or declines in its Approvals (a brief_approvals row, stage
 * "Creator"); nothing is offered until the brand has said yes. Optional, per
 * brief: BCN decides each time.
 */
export async function askBrandToApprove(input: { briefId: string; creatorIds: string[]; note?: string }): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = askBrandSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { briefId, creatorIds, note } = parsed.data;

  const admin = createAdminClient();
  const { data: brief } = await admin.from('briefs').select('id, title, brand_id, campaign_id, review_status').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'Brief not found.' };
  if (brief.review_status !== 'approved') return { ok: false, message: 'Accept this brief first. The brand asked for it, so it needs your yes before creators are chosen.' };
  const { data: where } = await admin.from('campaigns').select('status').eq('id', brief.campaign_id).maybeSingle();
  if (where?.status !== 'live') return { ok: false, message: where?.status === 'paused' ? 'This campaign is paused. Resume it first.' : 'Creators can only be chosen on a live campaign.' };

  const [{ data: creators }, { data: existing }, { data: deals }, { data: brand }] = await Promise.all([
    admin.from('creators').select('id, full_name, status').in('id', creatorIds),
    admin.from('brief_approvals').select('creator_id, status').eq('brief_id', briefId).eq('stage_label', CREATOR_STAGE).in('creator_id', creatorIds),
    admin.from('brief_creator_tracking').select('creator_id, offer_state').eq('brief_id', briefId).in('creator_id', creatorIds),
    admin.from('brands').select('name, contact_email, status').eq('id', brief.brand_id).maybeSingle(),
  ]);
  const onDeal = new Set((deals ?? []).filter((d) => ['offered', 'countered', 'accepted'].includes(d.offer_state)).map((d) => d.creator_id));
  const open = new Set((existing ?? []).filter((e) => e.status === 'pending' || e.status === 'approved').map((e) => e.creator_id));

  const sent: string[] = [];
  const skipped: string[] = [];
  for (const c of creators ?? []) {
    if (c.status !== 'approved') continue;
    if (onDeal.has(c.id) || open.has(c.id)) {
      skipped.push(c.full_name);
      continue;
    }
    const { error } = await admin.from('brief_approvals').insert({ brief_id: briefId, creator_id: c.id, stage_label: CREATOR_STAGE, details: note || null });
    if (error) return { ok: false, message: `Could not send ${c.full_name} to the brand.` };
    await logBriefEvent({ briefId, creatorId: c.id, actor: session.email, summary: `Sent ${c.full_name} to the brand for approval` });
    sent.push(c.full_name);
  }

  if (sent.length && brand?.contact_email && brand.status === 'active') {
    const mail = brandCreatorApprovalEmail(brand.name, brief.title, sent);
    queueEmail(brand.contact_email, mail.subject, mail.html, { context: { briefId, brandId: brief.brand_id } });
  }
  revalidateCampaign(brief.campaign_id);
  revalidatePath(ROUTES.brand.approvals);
  revalidatePath(ROUTES.brand.campaigns);
  const extra = skipped.length ? ` Already sent or already offered: ${skipped.join(', ')}.` : '';
  return sent.length ? { ok: true, message: `${sent.length === 1 ? sent[0] : `${sent.length} creators`} sent to the brand for approval. You offer once they say yes.${extra}` } : { ok: false, message: `Nothing sent.${extra}` };
}

const setFeeSchema = z.object({ briefId: z.string().uuid(), creatorId: z.string().uuid(), feePerVideo: z.preprocess(toRupees, z.number({ message: 'The fee must be a number, like 8,000.' }).int('The fee must be whole rupees.').min(1, 'Set a fee per video.').max(10_000_000, 'That fee looks too large.')) });

/**
 * A deal already agreed but with no fee on it (the ones brought over from
 * before offers existed): BCN records what was agreed. Only while the
 * creator has no invoice for the campaign, since an invoice fixes the
 * amount. Kept in the offer history so it can be seen later.
 */
export async function setAgreedFee(input: { briefId: string; creatorId: string; feePerVideo: number | string }): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = setFeeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { briefId, creatorId, feePerVideo } = parsed.data;

  const admin = createAdminClient();
  const [{ data: deal }, { data: brief }] = await Promise.all([
    admin.from('brief_creator_tracking').select('offer_state, videos, rate_per_video').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle(),
    admin.from('briefs').select('campaign_id, title').eq('id', briefId).maybeSingle(),
  ]);
  if (!deal || !brief || deal.offer_state !== 'accepted') return { ok: false, message: 'Only an agreed deal can have its fee set here.' };
  const { count: invoiced } = await admin.from('invoices').select('id', { count: 'exact', head: true }).eq('campaign_id', brief.campaign_id).eq('creator_id', creatorId).neq('status', 'void');
  if (invoiced) return { ok: false, message: 'This creator already has an invoice for the campaign, so the fee is fixed. Send the invoice back if it is wrong.' };

  const now = new Date().toISOString();
  const { error } = await admin.from('brief_creator_tracking').update({ rate_per_video: feePerVideo, updated_at: now, updated_by: session.email }).eq('brief_id', briefId).eq('creator_id', creatorId);
  if (error) return { ok: false, message: 'Could not save the fee.' };
  const { error: historyError } = await admin.from('deal_offers').insert({ brief_id: briefId, creator_id: creatorId, from_party: 'bcn', videos: deal.videos ?? 1, fee_per_video: feePerVideo, reason: 'Fee recorded by BCN', outcome: 'accepted', decided_at: now, created_by: session.email });
  if (historyError) return { ok: false, message: 'The fee was saved but its history was not. Try once more.' };
  await logBriefEvent({ briefId, creatorId, actor: session.email, summary: `Recorded the agreed fee: ${deal.videos ?? 1} × ₹${feePerVideo.toLocaleString('en-IN')}${deal.rate_per_video ? ` (was ₹${deal.rate_per_video.toLocaleString('en-IN')})` : ''}` });
  revalidateCampaign(brief.campaign_id);
  return { ok: true, message: 'Fee saved.' };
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
    const { error: acceptError } = await admin.rpc('accept_deal', { p_brief: briefId, p_creator: creatorId, p_offer: open!.id, p_withdraw: null, p_actor: session.email });
    if (acceptError) return { ok: false, message: acceptError.code === '23514' ? acceptError.message : 'Could not accept that. Nothing changed; refresh and try again.' };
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
