'use server';

import { failed } from '@/lib/health/events';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { financeDenied, runnerDenied, runnerDeniedForBrief } from '@/lib/admin/runner';
import { can, canDropOrCancel, canRunCampaign } from '@/lib/permissions';
import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { getCreatorContact } from '@/lib/data/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { NEEDS_0057, expireStaleOffers } from '@/lib/data/campaigns';
import { getStaffMember } from '@/lib/admin/staff';
import { lineColumns, offerWork, paidWork, workSum, workTotal } from '@/lib/pieces';
import { OFFER_HOURS, checkAnswer } from '@/lib/domain/offers';
import { breakdown, exceedsMaximum } from '@/lib/domain/money';
import { getMaximum } from '@/lib/data/briefLimits';
import { queueEmail } from '@/lib/email';
import { offerEmail, offerAnsweredEmail, invoiceReturnedEmail, invoicePaidEmail, campaignPausedEmail, campaignResumedEmail, droppedEmail, settlementPaidEmail, applicationDeclinedEmail } from '@/lib/emails/creator';
import { brandCreatorApprovalEmail, brandCampaignStatusEmail } from '@/lib/emails/brand';
import { adminLink, notifyTeam } from '@/lib/notifyTeam';
import { brandBriefReviewedEmail } from '@/lib/emails/brief';
import { z } from 'zod';
import { deadlineProblem, todayIST } from '@/lib/dates';
import { logBriefEvent } from '@/lib/activity';
import { answerCounterSchema, campaignSchema, cancelWithSettlementSchema, dropCreatorSchema, offerLineSchema, openToApplySchema, paymentSchema, returnInvoiceSchema, sendOffersSchema, settlementSchema, type AnswerCounterInput, type CampaignInput, type DropCreatorInput } from '@/lib/schemas/campaign';
import { toRupees } from '@/lib/schemas/money';
import type { OpenToApplyInput, SendOffersInput } from '@/lib/schemas/campaign';
import { ROUTES } from '@/lib/routes';
import type { ActionResult } from '@/app/actions/auth';

/**
 * BCN's side of campaigns (migration 0057): create and complete campaigns,
 * send offers and answer counter-offers, send back or pay invoices. Every
 * write goes through the service role; the database's own rules (no
 * invoice before the work is approved, no completed campaign with anyone
 * unpaid) still apply and their messages are passed on as they are.
 */

const ANSWER_HOURS = OFFER_HOURS;
/** The stage label of a creator sent to the brand for approval (a brief_approvals row). */
const CREATOR_STAGE = 'Creator';
/** Why this many more creators don't fit on a brief, or null. Creators who already hold a slot aren't counted twice. */
async function slotProblem(admin: ReturnType<typeof createAdminClient>, briefId: string, needed: number | null, creatorIds: string[]): Promise<string | null> {
  if (needed === null) return null;
  const { data, error } = await admin.rpc('brief_slot_holders', { p_brief: briefId });
  if (error) return null; // before migration 0063 there is no limit
  const holders = new Set((data ?? []).map((h) => h.creator_id));
  const free = Math.max(0, needed - holders.size);
  const extra = [...new Set(creatorIds)].filter((id) => !holders.has(id)).length;
  if (extra <= free) return null;
  return free === 0 ? `All ${needed} slots on this brief are taken.` : `Only ${free} slot${free === 1 ? ' is' : 's are'} free on this brief.`;
}

const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
const shortDate = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

function revalidateCampaign(campaignId: string) {
  revalidatePath(ROUTES.admin.campaigns);
  revalidatePath(`${ROUTES.admin.campaigns}/${campaignId}`);
  revalidatePath(ROUTES.admin.payments);
}

/** A finished or cancelled campaign is not work anyone can apply to: take its briefs out of Find work. */
async function closeBriefsToApply(admin: ReturnType<typeof createAdminClient>, campaignId: string) {
  const { error } = await admin.from('briefs').update({ open_for_applications: false }).eq('campaign_id', campaignId).eq('open_for_applications', true);
  if (error) await failed('campaign', 'Could not close the campaign’s briefs to applications.', error, { campaignId });
  revalidatePath(ROUTES.creator.opportunities);
}

const NEEDS_0063 = 'This needs migration 0063. Apply it in the Supabase SQL Editor first.';
const NEEDS_0062 = 'Statics need migration 0062. Apply it in the Supabase SQL Editor first.';
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Applicants turned down, one email each: the database closes a finished campaign's applications quietly. */
async function tellApplicants(admin: ReturnType<typeof createAdminClient>, briefId: string, title: string, creatorIds: string[]) {
  for (const id of [...new Set(creatorIds)]) {
    const contact = await getCreatorContact(admin, id);
    if (!contact?.email) continue;
    const mail = applicationDeclinedEmail(contact.fullName, title);
    queueEmail(contact.email, mail.subject, mail.html, { context: { briefId, creatorId: id } });
  }
}

/** Who is still waiting on an application in a campaign, before it closes: told once it has. */
async function waitingApplicants(admin: ReturnType<typeof createAdminClient>, campaignId: string) {
  const { data: briefs } = await admin.from('briefs').select('id, title').eq('campaign_id', campaignId);
  if (!briefs?.length) return [];
  const { data } = await admin.from('brief_applications').select('brief_id, creator_id').eq('status', 'pending').in('brief_id', briefs.map((b) => b.id));
  return (data ?? []).map((a) => ({ ...a, title: briefs.find((b) => b.id === a.brief_id)?.title ?? 'a brief' }));
}

/** A database rule's own sentence ("Can't complete yet. ..."), else a fallback. */
function ruleMessage(error: { code?: string; message?: string }, fallback: string): string {
  return error.code === '23514' && error.message ? error.message : fallback;
}

export async function createCampaign(input: CampaignInput): Promise<ActionResult & { campaignId?: string }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!can(session.role, 'campaigns.create')) return { ok: false, message: 'Your role cannot create campaigns.' };
  const parsed = campaignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const v = parsed.data;
  const late = deadlineProblem(v.dueOn, 'The deadline');
  if (late) return { ok: false, message: late };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('campaigns')
    .insert({
      brand_id: v.brandId,
      name: v.name,
      status: 'live',
      // The person who creates a campaign owns it. Nobody can create one for someone else.
      owner_email: session.email,
      starts_on: v.startsOn ?? null,
      due_on: v.dueOn ?? null,
      created_by: session.email,
    })
    .select('id')
    .single();
  if (error || !data) return { ok: false, message: isMissingSchema(error) ? NEEDS_0057 : ruleMessage(error ?? {}, 'Could not create the campaign.') };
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
  const { data: before } = await admin.from('campaigns').select('due_on, status, owner_email').eq('id', campaignId).maybeSingle();
  if (!before) return { ok: false, message: 'That campaign no longer exists.' };
  if (!canRunCampaign(session.role, session.email, { ownerId: before.owner_email ?? null })) {
    return { ok: false, message: 'Only the campaign’s owner or a Super Admin can change it.' };
  }
  if (before.status === 'completed' || before.status === 'cancelled') return { ok: false, message: 'This campaign is closed, so it can’t be edited.' };
  const late = deadlineProblem(v.dueOn, 'The deadline', before.due_on);
  if (late) return { ok: false, message: late };
  if (v.dueOn) {
    const { data: later } = await admin.from('briefs').select('title, deadline').eq('campaign_id', campaignId).gt('deadline', v.dueOn).order('deadline', { ascending: false }).limit(1);
    if (later?.length) return { ok: false, message: `“${later[0].title}” is due after that date. Move that brief’s deadline first.` };
  }
  const { error } = await admin
    .from('campaigns')
    .update({ name: v.name, starts_on: v.startsOn ?? null, due_on: v.dueOn ?? null })
    .eq('id', campaignId);
  if (error) return error.code === '23514' ? { ok: false, message: ruleMessage(error, 'Could not save the campaign.') } : failed('campaign', 'Could not save the campaign.', error);
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Changes saved.' };
}

/** A brand's request made live by BCN. */
export async function makeCampaignLive(campaignId: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  // Whoever accepts a brand's request owns the campaign, so only a role that can run one may.
  if (!can(session.role, 'campaigns.create')) return { ok: false, message: 'Your role cannot run campaigns.' };
  const { data, error } = await createAdminClient().from('campaigns').update({ status: 'live', owner_email: session.email }).eq('id', campaignId).eq('status', 'requested').select('id');
  if (error) return failed('campaign', 'Could not make it live.', error);
  if (!data?.length) return { ok: false, message: 'This request has already been answered.' };
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Campaign is live.' };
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
  { const denied = await runnerDenied(admin, session, campaignId); if (denied) return denied; }
  if (campaign.status === 'completed') return { ok: false, message: 'This campaign is already completed.' };
  if (campaign.status === 'paused') return { ok: false, message: 'This campaign is paused. Resume it before completing.' };
  if (campaign.status !== 'live') return { ok: false, message: 'Only a live campaign can be completed.' };
  if (!deals.some((d) => d.offer_state === 'accepted')) return { ok: false, message: 'No creator has agreed to any work on this campaign yet.' };

  const { data: blockers } = await admin.rpc('campaign_blockers', { p_campaign: campaignId });
  const b = blockers?.[0];
  if (b && (b.open_offers > 0 || b.unapproved_videos > 0 || b.unpaid_creators > 0)) {
    const parts = [
      b.open_offers ? `${b.open_offers} offer${b.open_offers === 1 ? '' : 's'} still open` : null,
      b.unapproved_videos ? `${b.unapproved_videos} deliverable${b.unapproved_videos === 1 ? '' : 's'} not approved` : null,
      b.unpaid_creators ? `${b.unpaid_creators} creator${b.unpaid_creators === 1 ? '' : 's'} not paid` : null,
    ].filter(Boolean);
    return { ok: false, message: `Can't complete yet: ${parts.join(', ')}.` };
  }

  const waiting = await waitingApplicants(admin, campaignId);
  const { error } = await admin.from('campaigns').update({ status: 'completed' }).eq('id', campaignId);
  if (error) return { ok: false, message: ruleMessage(error, 'Could not complete the campaign.') };
  await closeBriefsToApply(admin, campaignId);
  await admin.from('brief_applications').update({ status: 'declined', decided_at: new Date().toISOString() }).eq('status', 'pending').in('brief_id', [...new Set(waiting.map((w) => w.brief_id))]);
  for (const w of waiting) await tellApplicants(admin, w.brief_id, w.title, [w.creator_id]);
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
  { const denied = await runnerDenied(found.admin, session, campaignId); if (denied) return denied; }
  if (found.campaign.status !== 'live') return { ok: false, message: found.campaign.status === 'paused' ? 'It is already paused.' : 'Only a live campaign can be paused.' };

  const { error } = await found.admin.from('campaigns').update({ status: 'paused', pause_reason: parsed.data.reason || null }).eq('id', campaignId);
  if (error) return { ok: false, message: ruleMessage(error, 'Could not pause the campaign.') };
  await tellCreators(found.admin, found.deals.filter((d) => ['accepted', 'offered', 'countered'].includes(d.offer_state)).map((d) => d.creator_id), (n) => campaignPausedEmail(n, found.campaign.name));
  await tellBrandAndTeam(found.admin, campaignId, 'paused', session.email);
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Campaign paused. The creators and the brand are told, and dates are frozen.' };
}

/** Carry on: open offers get back the time the campaign was on hold. */
export async function resumeCampaign(campaignId: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const found = await campaignWithPeople(campaignId);
  if (!found) return { ok: false, message: 'That campaign no longer exists.' };
  { const denied = await runnerDenied(found.admin, session, campaignId); if (denied) return denied; }
  if (found.campaign.status !== 'paused') return { ok: false, message: 'This campaign is not paused.' };

  // One step in the database: live again, and every date later by the days on hold.
  const { data: days, error } = await found.admin.rpc('resume_campaign', { p_campaign: campaignId });
  if (error) return error.code === '23514' ? { ok: false, message: error.message } : failed('campaign', 'Could not resume the campaign.', error);
  await tellCreators(found.admin, found.deals.filter((d) => ['accepted', 'offered', 'countered'].includes(d.offer_state)).map((d) => d.creator_id), (n) => campaignResumedEmail(n, found.campaign.name));
  await tellBrandAndTeam(found.admin, campaignId, 'resumed', session.email);
  revalidateCampaign(campaignId);
  return { ok: true, message: days ? `Campaign is live again. Every date moved ${days} day${days === 1 ? '' : 's'} later.` : 'Campaign is live again.' };
}

/** A completed campaign opened again, for work that turned up after it was closed. */
export async function reopenCampaign(campaignId: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const found = await campaignWithPeople(campaignId);
  if (!found) return { ok: false, message: 'That campaign no longer exists.' };
  { const denied = await runnerDenied(found.admin, session, campaignId); if (denied) return denied; }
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
  { const denied = await runnerDenied(found.admin, session, campaignId); if (denied) return denied; }
  if (found.campaign.status === 'cancelled') return { ok: false, message: 'It is already cancelled.' };
  if (found.campaign.status === 'completed') return { ok: false, message: 'A completed campaign can’t be cancelled.' };
  if (found.deals.some((d) => d.offer_state === 'accepted')) return { ok: false, message: 'Creators have agreed to work on this campaign. Use “Cancel and settle” to record what each is owed.' };

  const open = found.deals.filter((d) => ['offered', 'countered'].includes(d.offer_state));
  const now = new Date().toISOString();
  const waiting = await waitingApplicants(found.admin, campaignId);
  const { error } = await found.admin.from('campaigns').update({ status: 'cancelled' }).eq('id', campaignId);
  if (error) return { ok: false, message: ruleMessage(error, 'Could not cancel the campaign.') };
  await closeBriefsToApply(found.admin, campaignId);
  // A request still waiting for review is answered with it, and the brand told.
  const { data: requests } = await found.admin.from('briefs').update({ review_status: 'declined' }).eq('campaign_id', campaignId).eq('origin', 'brand').eq('review_status', 'pending').select('id, title, brand_id');
  for (const b of requests ?? []) {
    const { data: brand } = await found.admin.from('brands').select('name, contact_email').eq('id', b.brand_id).maybeSingle();
    if (!brand?.contact_email) continue;
    const mail = brandBriefReviewedEmail(brand.name, b.title, 'declined');
    queueEmail(brand.contact_email, mail.subject, mail.html, { context: { briefId: b.id, brandId: b.brand_id } });
  }
  // Only after the campaign itself was allowed to close: withdraw what was still open.
  for (const d of open) {
    await found.admin.from('brief_creator_tracking').update({ offer_state: 'withdrawn', updated_at: now, updated_by: session.email }).eq('brief_id', d.brief_id).eq('creator_id', d.creator_id);
    await found.admin.from('deal_offers').update({ outcome: 'withdrawn', decided_at: now }).eq('brief_id', d.brief_id).eq('creator_id', d.creator_id).is('outcome', null);
  }
  await tellCreators(found.admin, open.map((d) => d.creator_id), (n) => offerAnsweredEmail(n, { brief: found.campaign.name, outcome: 'withdrawn', work: { videos: 0, statics: 0, feePerVideo: 0, feePerStatic: 0 }, final: false }));
  await tellBrandAndTeam(found.admin, campaignId, 'cancelled', session.email);
  if (waiting.length) await found.admin.from('brief_applications').update({ status: 'declined', decided_at: now }).eq('status', 'pending').in('brief_id', [...new Set(waiting.map((w) => w.brief_id))]);
  for (const w of waiting) await tellApplicants(found.admin, w.brief_id, w.title, [w.creator_id]);
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Campaign cancelled.' };
}

/** The brand by email and the team: a campaign was paused, resumed or cancelled. */
async function tellBrandAndTeam(admin: ReturnType<typeof createAdminClient>, campaignId: string, what: 'paused' | 'resumed' | 'cancelled', actor: string) {
  const { data: campaign } = await admin.from('campaigns').select('name, brand_id').eq('id', campaignId).maybeSingle();
  if (!campaign) return;
  const { data: brand } = await admin.from('brands').select('name, contact_email, status').eq('id', campaign.brand_id).maybeSingle();
  if (brand?.contact_email && brand.status === 'active') {
    const mail = brandCampaignStatusEmail(brand.name, campaign.name, what);
    queueEmail(brand.contact_email, mail.subject, mail.html, { context: { brandId: campaign.brand_id } });
  }
  await notifyTeam({ title: `${campaign.name} was ${what} by ${actor.split('@')[0]}`, link: await adminLink(`${ROUTES.admin.campaigns}/${campaignId}`) });
}

/**
 * The brand cancelled midway: every creator who agreed is settled with the
 * amount BCN confirms, open offers are withdrawn and the campaign is
 * cancelled, all in one database step.
 */
export async function cancelWithSettlement(input: z.input<typeof cancelWithSettlementSchema>): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = cancelWithSettlementSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const v = parsed.data;
  const found = await campaignWithPeople(v.campaignId);
  if (!found) return { ok: false, message: 'That campaign no longer exists.' };
  const { data: owned } = await found.admin.from('campaigns').select('owner_email').eq('id', v.campaignId).maybeSingle();
  if (!canDropOrCancel(session.role, session.email, { ownerId: owned?.owner_email ?? null })) return { ok: false, message: 'Only the campaign’s owner or a Super Admin can cancel it.' };

  const open = found.deals.filter((d) => ['offered', 'countered'].includes(d.offer_state));
  const waiting = await waitingApplicants(found.admin, v.campaignId);
  const { error } = await found.admin.rpc('cancel_campaign_with_settlement', {
    p_campaign: v.campaignId,
    p_settlements: v.settlements.map((x) => ({ creator_id: x.creatorId, amount: x.amount, product_to_return: x.productToReturn })),
    p_reason: v.reason,
    p_actor: session.email,
  });
  if (error) return error.code === '23514' ? { ok: false, message: error.message } : failed('campaign', 'Could not cancel the campaign.', error);

  await closeBriefsToApply(found.admin, v.campaignId);
  for (const x of v.settlements) {
    const contact = await getCreatorContact(found.admin, x.creatorId);
    if (!contact?.email) continue;
    const mail = droppedEmail(contact.fullName, found.campaign.name, x.amount);
    queueEmail(contact.email, mail.subject, mail.html, { context: { creatorId: x.creatorId } });
  }
  await tellCreators(found.admin, open.map((d) => d.creator_id), (n) => offerAnsweredEmail(n, { brief: found.campaign.name, outcome: 'withdrawn', work: { videos: 0, statics: 0, feePerVideo: 0, feePerStatic: 0 }, final: false }));
  if (waiting.length) await found.admin.from('brief_applications').update({ status: 'declined', decided_at: new Date().toISOString() }).eq('status', 'pending').in('brief_id', [...new Set(waiting.map((w) => w.brief_id))]);
  for (const w of waiting) await tellApplicants(found.admin, w.brief_id, w.title, [w.creator_id]);
  await tellBrandAndTeam(found.admin, v.campaignId, 'cancelled', session.email);
  revalidateCampaign(v.campaignId);
  revalidatePath(ROUTES.creator.briefs);
  const owed = v.settlements.reduce((s, x) => s + x.amount, 0);
  return { ok: true, message: owed ? `Cancelled. ${inr(owed)} in settlements is now in Payments to be paid.` : 'Cancelled. Everyone is told.' };
}

// ---------------------------------------------------------------------------
// Offers
// ---------------------------------------------------------------------------

/**
 * BCN picks: each creator gets their own offer (videos, statics, fees), with a
 * deadline to answer. Puts them on the brief if they aren't already. A
 * creator who has already agreed on this brief is skipped, not re-offered.
 */
export async function sendOffers(input: SendOffersInput): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = sendOffersSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { briefId, offers } = parsed.data;
  // Every offer lasts the same 48 hours (lib/domain/offers.ts); the form no longer sets it.
  const hours = OFFER_HOURS;

  const admin = createAdminClient();
  const { data: brief } = await admin.from('briefs').select('id, title, brand_id, campaign_id, review_status, deadline, creators_needed').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'Brief not found.' };
  { const denied = await runnerDenied(admin, session, brief.campaign_id); if (denied) return denied; }
  if (brief.deadline && brief.deadline < todayIST()) return { ok: false, message: 'This brief’s deadline has passed. Change it before sending offers.' };
  if (new Set(offers.map((o) => o.creatorId)).size !== offers.length) return { ok: false, message: 'A creator is listed twice.' };
  const full = await slotProblem(admin, briefId, brief.creators_needed, offers.map((o) => o.creatorId));
  if (full) return { ok: false, message: full };
  // A brief a brand asked for is BCN's to accept first, from the brief's own page.
  if (brief.review_status !== 'approved') return { ok: false, message: 'Accept this brief first. The brand asked for it, so it needs your yes before creators are chosen.' };
  const [{ data: brand }, { data: campaign }, { data: pricing }, { data: existing }, { data: creators }] = await Promise.all([
    admin.from('brands').select('name').eq('id', brief.brand_id).maybeSingle(),
    admin.from('campaigns').select('id, status').eq('id', brief.campaign_id).maybeSingle(),
    admin.from('brief_pricing').select('negotiable').eq('brief_id', briefId).maybeSingle(),
    admin.from('brief_creator_tracking').select('creator_id, offer_state').eq('brief_id', briefId),
    admin.from('creators').select('id, full_name, email, status, auth_user_id, left_at').in('id', offers.map((o) => o.creatorId)),
  ]);
  if (!campaign) return { ok: false, message: NEEDS_0057 };
  if (campaign.status !== 'live') return { ok: false, message: 'Offers can only go out on a live campaign.' };

  const { data: plan } = await admin.from('brief_plan').select('approve_creators').eq('brief_id', briefId).maybeSingle();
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
  // Work agreed after a creator invoiced a campaign could never be invoiced: one invoice per campaign.
  const { data: invoiced } = await admin.from('invoices').select('creator_id').eq('campaign_id', brief.campaign_id).in('status', ['sent', 'approved', 'paid']);
  const alreadyInvoiced = new Set((invoiced ?? []).map((i) => i.creator_id));
  const people = new Map((creators ?? []).map((c) => [c.id, c]));
  const expires = hoursFromNow(hours);
  let sent = 0;
  const skipped: string[] = [];
  const held: string[] = [];

  for (const o of offers) {
    const c = people.get(o.creatorId);
    if (!c || c.status !== 'approved' || c.left_at) continue;
    if (alreadyInvoiced.has(o.creatorId)) {
      held.push(`${c.full_name} (already invoiced this campaign, use a new one)`);
      continue;
    }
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
    if (plan?.approve_creators && !review) {
      held.push(`${c.full_name} (the brand approves creators on this brief: ask the brand first)`);
      continue;
    }
    if (review === 'pending' || review === 'changes_requested') {
      held.push(`${c.full_name} (${review === 'pending' ? 'waiting for the brand' : 'the brand declined'})`);
      continue;
    }
    const { error: linkError } = await admin.from('brief_creators').upsert({ brief_id: briefId, creator_id: o.creatorId }, { onConflict: 'brief_id,creator_id', ignoreDuplicates: true });
    if (linkError) return failed('campaign', `Could not add ${c.full_name} to the brief.`, linkError);
    const { error } = await admin.from('brief_creator_tracking').upsert(
      {
        brief_id: briefId,
        creator_id: o.creatorId,
        videos: o.videos,
        rate_per_video: o.feePerVideo,
        // Always written: a new offer without statics must not keep an earlier one's.
        statics: o.statics,
        rate_per_static: o.statics ? o.feePerStatic : null,
        ...lineColumns(o),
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
    if (error) {
      if (isMissingSchema(error)) return { ok: false, message: o.statics ? NEEDS_0062 : NEEDS_0057 };
      // They agreed a moment ago, say. One person's refusal doesn't stop the others.
      held.push(`${c.full_name} (${ruleMessage(error, 'could not be saved').replace(/\.$/, '')})`);
      continue;
    }
    await admin.from('deal_offers').update({ outcome: 'superseded', decided_at: new Date().toISOString() }).eq('brief_id', briefId).eq('creator_id', o.creatorId).is('outcome', null);
    const { error: offerError } = await admin.from('deal_offers').insert({
      brief_id: briefId,
      creator_id: o.creatorId,
      from_party: 'bcn',
      videos: o.videos,
      fee_per_video: o.feePerVideo,
      statics: o.statics,
      fee_per_static: o.statics ? o.feePerStatic : 0,
      ...lineColumns(o),
      created_by: session.email,
    });
    if (offerError) return failed('campaign', `The offer to ${c.full_name} was not fully saved. Send it again.`, offerError);
    if (c.email) {
      const mail = offerEmail(c.full_name, { brand: brand?.name ?? 'A brand', brief: brief.title, work: o, answerBy: shortDate(expires), negotiable: pricing?.negotiable ?? true });
      queueEmail(c.email, mail.subject, mail.html, { context: { briefId, creatorId: o.creatorId } });
    }
    // Anyone who applied through Find work is no longer waiting: they have their answer.
    await admin.from('brief_applications').update({ status: 'shortlisted', decided_at: new Date().toISOString() }).eq('brief_id', briefId).eq('creator_id', o.creatorId).eq('status', 'pending');
    await logBriefEvent({ briefId, creatorId: o.creatorId, actor: session.email, summary: `Offered ${c.full_name} ${workSum(o)}` });
    sent++;
  }

  revalidateCampaign(campaign.id);
  const note =
    (skipped.length ? ` Already agreed, so not re-offered: ${skipped.join(', ')}.` : '') +
    (held.length ? ` Not offered yet: ${held.join(', ')}.` : '');
  return sent ? { ok: true, message: `${sent} offer${sent === 1 ? '' : 's'} sent. They have ${hours} hours to answer.${note}` } : { ok: false, message: `No offers sent.${note}` };
}

// ---------------------------------------------------------------------------
// Open briefs: creators apply in Find work
// ---------------------------------------------------------------------------

/**
 * Opens a brief to apply in Find work, at a budget per creator (all of their
 * work on it) that is either fixed or open to the creator's own price. BCN still chooses: an
 * application is not an offer. Opening and closing are the only ways a brief
 * enters or leaves Find work.
 */
export async function openBriefToApply(input: OpenToApplyInput): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = openToApplySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { briefId, negotiable } = parsed.data;
  let budget = parsed.data.budget;

  const admin = createAdminClient();
  const { data: brief } = await admin.from('briefs').select('id, title, campaign_id, review_status, deadline').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'Brief not found.' };
  const { data: owned } = await admin.from('campaigns').select('owner_email').eq('id', brief.campaign_id).maybeSingle();
  if (!canRunCampaign(session.role, session.email, { ownerId: owned?.owner_email ?? null })) return { ok: false, message: 'Only the campaign’s owner or a Super Admin can open this brief.' };
  // Once the brief has money lines, the budget creators see is their total: one source of truth.
  const { data: lines } = await admin.from('brief_money').select('videos, content_fee_per_video, ad_rights_months, ad_rights_fee, posting_fee').eq('brief_id', briefId).maybeSingle();
  if (lines) budget = breakdown({ videos: lines.videos, contentFeePerVideo: lines.content_fee_per_video, adRightsMonths: lines.ad_rights_months as 1 | 3 | 6 | 12 | null, adRightsFee: lines.ad_rights_fee, postingFee: lines.posting_fee }).total;
  if (brief.deadline && brief.deadline < todayIST()) return { ok: false, message: 'This brief’s deadline has passed. Change it before opening the brief.' };
  if (brief.review_status !== 'approved') return { ok: false, message: 'Accept this brief first. A brief the brand asked for needs your yes before creators can see it.' };
  const { data: campaign } = await admin.from('campaigns').select('status').eq('id', brief.campaign_id).maybeSingle();
  if (campaign?.status !== 'live') return { ok: false, message: campaign?.status === 'paused' ? 'This campaign is paused. Resume it first.' : 'A brief can only be opened on a live campaign.' };

  const { error: priceError } = await admin.from('brief_pricing').upsert({ brief_id: briefId, creator_pay: budget, negotiable, updated_at: new Date().toISOString() });
  if (priceError) return { ok: false, message: ruleMessage(priceError, 'Could not save the budget, so the brief was not opened.') };
  const { error } = await admin.from('briefs').update({ open_for_applications: true }).eq('id', briefId);
  if (error) return error.code === '23514' ? { ok: false, message: ruleMessage(error, 'Could not open the brief.') } : failed('campaign', 'Could not open the brief.', error);
  await logBriefEvent({ briefId, actor: session.email, summary: `Opened it to apply at ${inr(budget)} per creator, ${negotiable ? "open to a creator's own price" : 'fixed'}` });
  revalidateCampaign(brief.campaign_id);
  revalidatePath(ROUTES.creator.opportunities);
  return { ok: true, message: 'Open to apply. Approved creators can see it in Find work.' };
}

/** Takes a brief out of Find work. Applicants still waiting can be turned down in the same step. */
export async function closeBriefToApply(briefId: string, declineWaiting: boolean): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const admin = createAdminClient();
  const { data: brief } = await admin.from('briefs').select('id, campaign_id, open_for_applications').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'Brief not found.' };
  { const denied = await runnerDenied(admin, session, brief.campaign_id); if (denied) return denied; }
  if (!brief.open_for_applications) return { ok: false, message: 'It is not open to apply.' };

  const { error } = await admin.from('briefs').update({ open_for_applications: false }).eq('id', briefId);
  if (error) return failed('campaign', 'Could not close it.', error);
  let declined = 0;
  if (declineWaiting) {
    const { data, error: declineError } = await admin.from('brief_applications').update({ status: 'declined', decided_at: new Date().toISOString() }).eq('brief_id', briefId).eq('status', 'pending').select('id, creator_id');
    if (declineError) return failed('campaign', 'Closed, but the waiting applications could not be turned down.', declineError);
    declined = data?.length ?? 0;
    const { data: about } = await admin.from('briefs').select('title').eq('id', briefId).maybeSingle();
    await tellApplicants(admin, briefId, about?.title ?? 'a brief', (data ?? []).map((a) => a.creator_id));
  }
  await logBriefEvent({ briefId, actor: session.email, summary: declineWaiting ? `Closed it to applications and turned down ${declined} waiting` : 'Closed it to applications' });
  revalidateCampaign(brief.campaign_id);
  revalidatePath(ROUTES.creator.opportunities);
  return { ok: true, message: declineWaiting ? `Closed. ${declined} waiting applicant${declined === 1 ? ' is' : 's are'} turned down and emailed.` : 'Closed. No new applications. Waiting applicants stay for you to answer.' };
}

/** Turns one applicant down. They see "Not selected" in Find work, and are emailed once. */
export async function declineApplication(applicationId: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  {
    const { data: target } = await createAdminClient().from('brief_applications').select('brief_id').eq('id', applicationId).maybeSingle();
    if (target) { const denied = await runnerDeniedForBrief(createAdminClient(), session, target.brief_id); if (denied) return denied; }
  }
  const admin = createAdminClient();
  const { data: app, error } = await admin.from('brief_applications').update({ status: 'declined', decided_at: new Date().toISOString() }).eq('id', applicationId).eq('status', 'pending').select('brief_id, creator_id').maybeSingle();
  if (error) return failed('campaign', 'Could not turn this application down.', error);
  if (!app) return { ok: false, message: 'That application has already been answered.' };
  const [{ data: brief }, { data: creator }] = await Promise.all([admin.from('briefs').select('campaign_id, title').eq('id', app.brief_id).maybeSingle(), admin.from('creators').select('full_name').eq('id', app.creator_id).maybeSingle()]);
  await logBriefEvent({ briefId: app.brief_id, creatorId: app.creator_id, actor: session.email, summary: `Turned down ${creator?.full_name ?? 'a creator'}'s application` });
  await tellApplicants(admin, app.brief_id, brief?.title ?? 'a brief', [app.creator_id]);
  if (brief) revalidateCampaign(brief.campaign_id);
  revalidatePath(ROUTES.creator.opportunities);
  return { ok: true, message: 'Turned down. They are emailed.' };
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
  const { data: brief } = await admin.from('briefs').select('id, title, brand_id, campaign_id, review_status, creators_needed').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'Brief not found.' };
  { const denied = await runnerDenied(admin, session, brief.campaign_id); if (denied) return denied; }
  if (brief.review_status !== 'approved') return { ok: false, message: 'Accept this brief first. The brand asked for it, so it needs your yes before creators are chosen.' };
  const full = await slotProblem(admin, briefId, brief.creators_needed, creatorIds);
  if (full) return { ok: false, message: full };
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
    if (error) return error.code === '23514' ? { ok: false, message: ruleMessage(error, '') } : failed('campaign', `Could not send ${c.full_name} to the brand.`, error);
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

const feeField = z.preprocess(toRupees, z.number({ message: 'The fee must be a number, like 8,000.' }).int('The fee must be whole rupees.').min(0).max(10_000_000, 'That fee looks too large.'));
const setFeeSchema = z.object({ briefId: z.string().uuid(), creatorId: z.string().uuid(), feePerVideo: feeField.default(0), feePerStatic: feeField.default(0) });

/**
 * A deal already agreed but with no fee on it (the ones brought over from
 * before offers existed): BCN records what was agreed. Only while the
 * creator has no invoice for the campaign, since an invoice fixes the
 * amount. Kept in the offer history so it can be seen later.
 */
export async function setAgreedFee(input: { briefId: string; creatorId: string; feePerVideo?: number | string; feePerStatic?: number | string }): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = setFeeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { briefId, creatorId, feePerVideo, feePerStatic } = parsed.data;

  const admin = createAdminClient();
  const [{ data: deal }, { data: brief }] = await Promise.all([
    admin.from('brief_creator_tracking').select('*').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle(),
    admin.from('briefs').select('campaign_id, title').eq('id', briefId).maybeSingle(),
  ]);
  if (!deal || !brief || deal.offer_state !== 'accepted') return { ok: false, message: 'Only an agreed deal can have its fee set here.' };
  { const denied = await runnerDenied(admin, session, brief.campaign_id); if (denied) return denied; }
  const work = { ...paidWork(deal), feePerVideo, feePerStatic };
  if (work.videos > 0 && feePerVideo < 1) return { ok: false, message: 'Set a fee per video.' };
  if (work.statics > 0 && feePerStatic < 1) return { ok: false, message: 'Set a fee per static.' };
  const { count: invoiced } = await admin.from('invoices').select('id', { count: 'exact', head: true }).eq('campaign_id', brief.campaign_id).eq('creator_id', creatorId).in('status', ['sent', 'approved', 'paid']);
  if (invoiced) return { ok: false, message: 'This creator already has an invoice for the campaign, so the fee is fixed. Send the invoice back if it is wrong.' };

  const now = new Date().toISOString();
  const { error } = await admin.from('brief_creator_tracking').update({ rate_per_video: feePerVideo, ...(work.statics ? { rate_per_static: feePerStatic } : {}), updated_at: now, updated_by: session.email }).eq('brief_id', briefId).eq('creator_id', creatorId);
  if (error) return error.code === '23514' ? { ok: false, message: ruleMessage(error, 'Could not save the fee.') } : failed('campaign', 'Could not save the fee.', error);
  const { error: historyError } = await admin.from('deal_offers').insert({ brief_id: briefId, creator_id: creatorId, from_party: 'bcn', videos: work.videos, fee_per_video: feePerVideo, statics: work.statics, fee_per_static: work.statics ? feePerStatic : 0, reason: 'Fee recorded by BCN', outcome: 'accepted', decided_at: now, created_by: session.email });
  if (historyError) return failed('campaign', 'The fee was saved but its history was not. Try once more.', historyError);
  await logBriefEvent({ briefId, creatorId, actor: session.email, summary: `Recorded the agreed fee: ${workSum(work)}${deal.rate_per_video ? ` (was ${workSum(paidWork(deal))})` : ''}` });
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
  { const denied = await runnerDenied(admin, session, brief.campaign_id); if (denied) return denied; }
  const history = offers ?? [];
  const maximum = a.kind === 'accept' || a.kind === 'counter' ? await getMaximum(admin, briefId) : null;
  const open = [...history].reverse().find((o) => o.outcome === null);
  const lastBcn = [...history].reverse().find((o) => o.from_party === 'bcn');
  // An agreed, declined or closed deal has nothing to withdraw.
  if (a.kind === 'withdraw' && !['offered', 'countered'].includes(deal.offer_state)) {
    return { ok: false, message: deal.offer_state === 'accepted' ? 'They have already agreed, so the offer can’t be withdrawn.' : 'This offer is already closed.' };
  }
  if (a.kind !== 'withdraw' && (deal.offer_state !== 'countered' || !open || open.from_party !== 'creator')) {
    return { ok: false, message: 'There is no suggested fee waiting for an answer.' };
  }

  const now = new Date().toISOString();
  let work = open ? offerWork(open) : paidWork(deal);
  let final = false;
  let outcome: 'accepted' | 'countered' | 'kept' | 'withdrawn';

  if (a.kind === 'accept' && open && exceedsMaximum(workTotal(offerWork(open)), maximum) && !a.acceptAboveMaximum) {
    return { ok: false, message: 'Their ask is above the most you set for this brief. Confirm to accept it anyway, or answer with a lower final offer.' };
  }
  if (a.kind === 'accept') {
    const { error: acceptError } = await admin.rpc('accept_deal', { p_brief: briefId, p_creator: creatorId, p_offer: open!.id, p_withdraw: null, p_actor: session.email });
    if (acceptError) return { ok: false, message: acceptError.code === '23514' ? acceptError.message : 'Could not accept that. Nothing changed; refresh and try again.' };
    outcome = 'accepted';
  } else if (a.kind === 'withdraw') {
    // Matched on the open states again, so an offer accepted a moment ago is not undone.
    const { data: closed, error: withdrawError } = await admin
      .from('brief_creator_tracking')
      .update({ offer_state: 'withdrawn', updated_by: session.email, updated_at: now })
      .eq('brief_id', briefId)
      .eq('creator_id', creatorId)
      .in('offer_state', ['offered', 'countered'])
      .select('creator_id');
    if (withdrawError || !closed?.length) return { ok: false, message: 'They answered a moment ago. Refresh to see where it stands.' };
    if (open) await admin.from('deal_offers').update({ outcome: 'withdrawn', decided_at: now }).eq('id', open.id);
    outcome = 'withdrawn';
  } else {
    if (a.kind === 'counter') {
      if (work.videos > 0 && a.feePerVideo < 1) return { ok: false, message: 'Set a fee per video.' };
      if (work.statics > 0 && a.feePerStatic < 1) return { ok: false, message: 'Set a fee per static.' };
      work = { ...work, feePerVideo: a.feePerVideo, feePerStatic: a.feePerStatic };
      const limit = checkAnswer({ answer: 'final_offer', askedTotal: open ? workTotal(offerWork(open)) : 0, finalTotal: workTotal(work), maximum });
      if (!limit.ok) return { ok: false, message: limit.reason };
    } else if (lastBcn) work = offerWork(lastBcn);
    final = a.kind === 'keep' ? true : a.final;
    const { data: moved, error: moveError } = await admin
      .from('brief_creator_tracking')
      .update({
        offer_state: 'offered',
        offer_final: final,
        rate_per_video: work.feePerVideo,
        videos: work.videos,
        statics: work.statics,
        rate_per_static: work.statics ? work.feePerStatic : null,
        ...lineColumns(work),
        offer_sent_at: now,
        offer_expires_at: hoursFromNow(ANSWER_HOURS),
        updated_by: session.email,
        updated_at: now,
      })
      .eq('brief_id', briefId)
      .eq('creator_id', creatorId)
      .eq('offer_state', 'countered')
      .select('creator_id');
    if (moveError || !moved?.length) return { ok: false, message: 'They answered a moment ago. Refresh to see where it stands.' };
    await admin.from('deal_offers').update({ outcome: 'countered', decided_at: now }).eq('id', open!.id);
    const { error: historyError } = await admin.from('deal_offers').insert({
      brief_id: briefId,
      creator_id: creatorId,
      from_party: 'bcn',
      videos: work.videos,
      fee_per_video: work.feePerVideo,
      statics: work.statics,
      fee_per_static: work.statics ? work.feePerStatic : 0,
      ...lineColumns(work),
      reason: a.kind === 'counter' ? (a.note ?? null) : null,
      is_final: final,
      created_by: session.email,
    });
    if (historyError) return failed('campaign', 'Your answer was not fully saved. Send it again.', historyError);
    outcome = a.kind === 'keep' ? 'kept' : 'countered';
  }

  const contact = await getCreatorContact(admin, creatorId);
  if (contact?.email) {
    const mail = offerAnsweredEmail(contact.fullName, { brief: brief.title, outcome, work, final });
    queueEmail(contact.email, mail.subject, mail.html, { context: { briefId, creatorId } });
  }
  await logBriefEvent({ briefId, creatorId, actor: session.email, summary: { accepted: 'Accepted their fee', countered: `Countered at ${workSum(work)}${final ? ', final' : ''}`, kept: 'Kept the first offer as final', withdrawn: 'Withdrew the offer' }[outcome] });
  revalidateCampaign(brief.campaign_id);
  return { ok: true, message: { accepted: 'Fee agreed. Their agreement is next.', countered: final ? 'Final offer sent. They can accept or decline.' : 'Counter-offer sent.', kept: 'First offer kept as final. They can accept or decline.', withdrawn: 'Offer withdrawn. They have been told.' }[outcome] };
}


const fillBriefSchema = z.object({
  briefId: z.string().uuid(),
  offers: z.array(offerLineSchema).max(50),
  /** Creators whose profiles go to the brand first, instead of an offer. */
  askIds: z.array(z.string().uuid()).max(30),
  note: z.string().trim().max(500, 'Keep the note under 500 characters.').optional(),
  /** What happens to the slots left: open to apply at a budget, closed, or left as they are (nothing is left). */
  rest: z.discriminatedUnion('kind', [z.object({ kind: z.literal('open'), budget: z.union([z.string(), z.number()]), negotiable: z.boolean() }), z.object({ kind: z.literal('close') }), z.object({ kind: z.literal('keep') })]),
});

/**
 * The creators step of a brief, sent as one: offers to the creators picked
 * (or their profiles to the brand), and the slots left opened to apply or
 * closed. Each part is checked before anything is sent.
 */
export async function fillBrief(input: z.input<typeof fillBriefSchema>): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = fillBriefSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  { const denied = await runnerDeniedForBrief(createAdminClient(), session, parsed.data.briefId); if (denied) return denied; }
  const { briefId, offers, askIds, note, rest } = parsed.data;
  const open = rest.kind === 'open' ? { budget: rest.budget, negotiable: rest.negotiable } : null;
  const opening = open ? openToApplySchema.safeParse({ briefId, ...open }) : null;
  if (opening && !opening.success) return { ok: false, message: opening.error.issues[0].message };

  const { data: brief } = await createAdminClient().from('briefs').select('open_for_applications').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'Brief not found.' };
  if (!offers.length && !askIds.length && !open && !(rest.kind === 'close' && brief.open_for_applications)) return { ok: false, message: 'Add a creator, or open the slots to apply.' };

  const done: string[] = [];
  if (offers.length) {
    const sent = await sendOffers({ briefId, offers });
    if (!sent.ok) return sent;
    if (sent.message) done.push(sent.message);
  }
  if (askIds.length) {
    const asked = await askBrandToApprove({ briefId, creatorIds: askIds, note });
    if (!asked.ok) return { ok: false, message: [...done, asked.message].join(' ') };
    if (asked.message) done.push(asked.message);
  }
  if (open) {
    const opened = await openBriefToApply({ briefId, ...open });
    if (!opened.ok) return { ok: false, message: [...done, opened.message].join(' ') };
    done.push('Open to apply.');
  } else if (rest.kind === 'close' && brief.open_for_applications) {
    const closed = await closeBriefToApply(briefId, false);
    if (!closed.ok) return { ok: false, message: [...done, closed.message].join(' ') };
    done.push('Closed to applications.');
  }
  return { ok: true, message: done.join(' ') };
}

const acceptApplicationSchema = z.object({
  applicationId: z.string().uuid(),
  videos: z.coerce.number().int().min(0).max(20),
  feePerVideo: z.coerce.number().int().min(0).max(10_000_000).default(0),
  statics: z.coerce.number().int().min(0).max(20).default(0),
  feePerStatic: z.coerce.number().int().min(0).max(10_000_000).default(0),
  adRightsMonths: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]).nullable().default(null),
  adRightsFee: z.coerce.number().int().min(0).max(10_000_000).default(0),
  postingFee: z.coerce.number().int().min(0).max(10_000_000).default(0),
});

/**
 * Yes to an application, at the price the creator applied at (their own, or
 * the budget): they are agreed straight away, with no offer to answer. The
 * fees for each kind must add up to that price; any other amount is an offer.
 */
export async function acceptApplication(input: z.input<typeof acceptApplicationSchema>): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const parsed = acceptApplicationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: 'Check the videos, statics and fees.' };
  const v = parsed.data;

  const admin = createAdminClient();
  const { data: app } = await admin.from('brief_applications').select('brief_id, creator_id').eq('id', v.applicationId).maybeSingle();
  if (!app) return { ok: false, message: 'That application no longer exists.' };
  { const denied = await runnerDeniedForBrief(admin, session, app.brief_id); if (denied) return denied; }
  const { data: brief } = await admin.from('briefs').select('title, campaign_id').eq('id', app.brief_id).maybeSingle();
  // The same checks as an offer, before the database's own.
  const { data: invoiced } = await admin.from('invoices').select('id').eq('campaign_id', brief?.campaign_id ?? '').eq('creator_id', app.creator_id).in('status', ['sent', 'approved', 'paid']).limit(1);
  if (invoiced?.length) return { ok: false, message: 'They have already invoiced this campaign, so new work can’t be added to it.' };

  const { error } = await admin.rpc('accept_application', { p_application: v.applicationId, p_videos: v.videos, p_fee_video: v.feePerVideo, p_statics: v.statics, p_fee_static: v.feePerStatic, p_actor: session.email, ...(v.adRightsFee || v.postingFee ? { p_ad_months: v.adRightsFee ? v.adRightsMonths : null, p_ad_fee: v.adRightsFee, p_posting: v.postingFee } : {}) });
  if (error) {
    if (error.code === '23514') return { ok: false, message: error.message };
    if (error.code === 'PGRST202' || isMissingSchema(error)) return { ok: false, message: NEEDS_0063 };
    return failed('campaign', 'Could not accept this application.', error);
  }
  const work = { videos: v.videos, statics: v.statics, feePerVideo: v.feePerVideo, feePerStatic: v.feePerStatic, adRightsMonths: v.adRightsMonths, adRightsFee: v.adRightsFee, postingFee: v.postingFee };
  const contact = await getCreatorContact(admin, app.creator_id);
  if (contact?.email) {
    const mail = offerAnsweredEmail(contact.fullName, { brief: brief?.title ?? 'a brief', outcome: 'accepted', work, final: false });
    queueEmail(contact.email, mail.subject, mail.html, { context: { briefId: app.brief_id, creatorId: app.creator_id } });
  }
  await logBriefEvent({ briefId: app.brief_id, creatorId: app.creator_id, actor: session.email, summary: `Accepted ${contact?.fullName ?? 'a creator'}'s application at ${workSum(work)}` });
  if (brief) revalidateCampaign(brief.campaign_id);
  revalidatePath(ROUTES.creator.opportunities);
  return { ok: true, message: `Accepted. ${contact?.fullName ?? 'They'} ${contact ? 'is' : 'are'} emailed, and their agreement is next.` };
}

// ---------------------------------------------------------------------------
// Dropping a creator (migration 0063)
// ---------------------------------------------------------------------------

/**
 * Takes a creator who agreed off a campaign, recording what BCN owes them
 * (zero included). Super Admin, or the campaign's owner. Their slot is free again, they can't send
 * work or invoice, and the campaign waits for an amount above zero to be paid.
 */
export async function dropCreator(input: DropCreatorInput): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Sign in again to do this.' };
  const parsed = dropCreatorSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { campaignId, creatorId, amount, reason, productToReturn } = parsed.data;

  const admin = createAdminClient();
  // Super Admin: any campaign. Executor: only their own. Finance + HR: never.
  const { data: owned } = await admin.from('campaigns').select('owner_email').eq('id', campaignId).maybeSingle();
  if (!owned) return { ok: false, message: 'That campaign no longer exists.' };
  if (!canDropOrCancel(session.role, session.email, { ownerId: owned.owner_email ?? null })) {
    return { ok: false, message: 'Only the campaign’s owner or a Super Admin can drop a creator.' };
  }
  const { error } = await admin.rpc('drop_creator', { p_campaign: campaignId, p_creator: creatorId, p_amount: amount, p_reason: reason, p_actor: session.email });
  if (error) {
    if (error.code === '23514') return { ok: false, message: error.message };
    if (isMissingSchema(error) || error.code === 'PGRST202') return { ok: false, message: NEEDS_0063 };
    return failed('campaign', 'Could not drop this creator.', error);
  }
  if (productToReturn) {
    const { error: returnError } = await admin.from('campaign_creators').update({ product_to_return: true }).eq('campaign_id', campaignId).eq('creator_id', creatorId);
    if (returnError && !isMissingSchema(returnError)) return failed('campaign', 'Dropped, but the product return was not recorded.', returnError);
  }
  const [{ data: campaign }, contact, { data: briefs }] = await Promise.all([admin.from('campaigns').select('name').eq('id', campaignId).maybeSingle(), getCreatorContact(admin, creatorId), admin.from('briefs').select('id').eq('campaign_id', campaignId)]);
  for (const b of briefs ?? []) {
    const { count } = await admin.from('brief_creator_tracking').select('creator_id', { count: 'exact', head: true }).eq('brief_id', b.id).eq('creator_id', creatorId);
    if (count) await logBriefEvent({ briefId: b.id, creatorId, actor: session.email, summary: `Dropped ${contact?.fullName ?? 'a creator'}, ${inr(amount)} owed: "${reason}"` });
  }
  if (contact?.email) {
    const mail = droppedEmail(contact.fullName, campaign?.name ?? 'a campaign', amount);
    queueEmail(contact.email, mail.subject, mail.html, { context: { creatorId } });
  }
  revalidateCampaign(campaignId);
  revalidatePath(ROUTES.creator.briefs);
  return { ok: true, message: `Dropped. ${contact?.fullName ?? 'They'} ${contact ? 'is' : 'are'} emailed.` };
}

/** What a dropped creator was owed, paid by bank transfer. */
export async function recordSettlement(input: z.input<typeof settlementSchema>): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  { const denied = financeDenied(session); if (denied) return denied; }
  const parsed = settlementSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { campaignId, creatorId, paidOn, reference } = parsed.data;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('campaign_creators')
    .update({ settlement_paid_on: paidOn, settlement_reference: reference.replace(/\s+/g, ' ') })
    .eq('campaign_id', campaignId)
    .eq('creator_id', creatorId)
    .select('settlement_amount')
    .maybeSingle();
  if (error) return error.code === '23514' ? { ok: false, message: error.message } : isMissingSchema(error) ? { ok: false, message: NEEDS_0063 } : failed('campaign', 'Could not record the payment.', error);
  if (!data) return { ok: false, message: 'This creator is not on the campaign.' };

  const [{ data: campaign }, contact] = await Promise.all([admin.from('campaigns').select('name').eq('id', campaignId).maybeSingle(), getCreatorContact(admin, creatorId)]);
  if (contact?.email) {
    const mail = settlementPaidEmail(contact.fullName, campaign?.name ?? 'a campaign', data.settlement_amount ?? 0, paidOn, reference);
    queueEmail(contact.email, mail.subject, mail.html, { context: { creatorId } });
  }
  revalidateCampaign(campaignId);
  return { ok: true, message: 'Marked as paid. They are emailed the UTR.' };
}

// ---------------------------------------------------------------------------
// Invoices and payments
// ---------------------------------------------------------------------------

export async function returnInvoice(input: { invoiceId: string; reason: string }): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  { const denied = financeDenied(session); if (denied) return denied; }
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
  { const denied = financeDenied(session); if (denied) return denied; }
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
