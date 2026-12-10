'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { financeDenied, runnerDenied, runnerDeniedForBrief } from '@/lib/admin/runner';
import { getApprovedCreator } from '@/lib/auth/current';
import { ADMIN_SESSION_ENDED, SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { getCreatorContact } from '@/lib/data/admin';
import { queueEmail } from '@/lib/email';
import { workNoticeEmail } from '@/lib/emails/creator';
import { adminLink, notifyTeam } from '@/lib/notifyTeam';
import { logBriefEvent } from '@/lib/activity';
import { failed } from '@/lib/health/events';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { toRupees } from '@/lib/schemas/money';
import { isRealDate, todayIST } from '@/lib/dates';
import { addDays } from '@/lib/domain/schedule';
import { ROUTES } from '@/lib/routes';
import type { ActionResult } from '@/app/actions/auth';

/**
 * The things that go wrong on a job (docs/BCN_PROTOTYPE_PROMPT.md, "When
 * things go wrong"). The platform flags; a person at BCN decides, here. Every
 * action checks who is asking, and the database checks what must be true.
 */

const NEEDS_0069 = 'This needs migration 0069. Apply it first.';
const id = z.string().uuid();
const days = z.coerce.number({ message: 'Days must be a number.' }).int('Whole days.').min(1, 'At least one day.').max(60, 'At most 60 days at a time.');
const money = z.preprocess(toRupees, z.number({ message: 'The amount must be a number, like 1,500.' }).int('Whole rupees.').min(1, 'Set the amount.').max(10_000_000, 'That looks too large.'));
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

type Admin = ReturnType<typeof createAdminClient>;

const dbMessage = (error: { code?: string; message?: string }, fallback: string) => (error.code === '23514' && error.message ? error.message : isMissingSchema(error) || error.code === 'PGRST202' ? NEEDS_0069 : fallback);

async function tellCreator(admin: Admin, briefId: string, creatorId: string, subject: string, what: string, todo: string) {
  const [contact, { data: brief }] = await Promise.all([getCreatorContact(admin, creatorId), admin.from('briefs').select('title').eq('id', briefId).maybeSingle()]);
  if (!contact?.email) return;
  const mail = workNoticeEmail(contact.fullName, subject, brief?.title ?? 'your campaign', what, todo);
  queueEmail(contact.email, mail.subject, mail.html, { context: { briefId, creatorId } });
}

async function refresh(admin: Admin, briefId: string) {
  const { data: brief } = await admin.from('briefs').select('brand_id, campaign_id').eq('id', briefId).maybeSingle();
  if (!brief) return;
  revalidatePath(`${ROUTES.admin.brands}/${brief.brand_id}/briefs/${briefId}`);
  revalidatePath(`${ROUTES.admin.campaigns}/${brief.campaign_id}`);
  revalidatePath(ROUTES.admin.inbox);
  revalidatePath(ROUTES.creator.briefs);
}

/** Signed in, allowed to run this brief's campaign, and the campaign still open. */
async function runner(briefId: string) {
  const session = await getAdminSession();
  if (!session) return { refusal: { ok: false as const, message: ADMIN_SESSION_ENDED } };
  const admin = createAdminClient();
  const denied = await runnerDeniedForBrief(admin, session, briefId);
  if (denied) return { refusal: denied };
  const { data: brief } = await admin.from('briefs').select('campaign_id').eq('id', briefId).maybeSingle();
  const { data: campaign } = await admin.from('campaigns').select('status').eq('id', brief?.campaign_id ?? '').maybeSingle();
  if (campaign?.status === 'completed' || campaign?.status === 'cancelled') return { refusal: { ok: false as const, message: 'This campaign has ended.' } };
  return { admin, session };
}

/** BCN gives one creator more days: every step they still have moves later. */
async function addExtraDays(admin: Admin, briefId: string, creatorId: string, extra: number): Promise<string | null> {
  const { data: link, error } = await admin.from('brief_creators').select('extra_days, video_due_date').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle();
  if (error) return dbMessage(error, 'Could not read their dates.');
  if (!link) return 'This creator is no longer on the brief.';
  const next = (link.extra_days ?? 0) + extra;
  if (next > 365) return 'That is more than a year of extra days.';
  const saved = await admin.from('brief_creators').update({ extra_days: next }).eq('brief_id', briefId).eq('creator_id', creatorId);
  if (saved.error) return dbMessage(saved.error, 'Could not save the extra days.');
  if (link.video_due_date) {
    // Counted from today when the date has already passed, so "5 more days" means five days from now.
    const from = link.video_due_date < todayIST() ? todayIST() : link.video_due_date;
    const moved = await admin.from('brief_creators').update({ video_due_date: addDays(from, extra) }).eq('brief_id', briefId).eq('creator_id', creatorId);
    // The campaign's own end date can hold it: the extra days still apply to the other steps.
    if (moved.error && moved.error.code !== '23514') return 'The extra days were saved but the video date was not.';
    if (moved.error) return moved.error.message ?? 'The video can’t be due after the campaign. Move the campaign date first.';
  }
  return null;
}

export async function giveMoreDays(briefId: string, creatorId: string, extra: number | string): Promise<ActionResult> {
  const parsed = z.object({ briefId: id, creatorId: id, extra: days }).safeParse({ briefId, creatorId, extra });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const r = await runner(parsed.data.briefId);
  if ('refusal' in r) return r.refusal!;
  const problem = await addExtraDays(r.admin, briefId, creatorId, parsed.data.extra);
  if (problem) return { ok: false, message: problem };
  await logBriefEvent({ briefId, creatorId, actor: r.session.email, summary: `Gave ${parsed.data.extra} more days` });
  await tellCreator(r.admin, briefId, creatorId, 'You have more time', `BCN moved your dates by ${parsed.data.extra} day${parsed.data.extra === 1 ? '' : 's'}.`, 'See the new dates on your work.');
  await refresh(r.admin, briefId);
  return { ok: true, message: `${parsed.data.extra} more days given. The creator is emailed.` };
}

const problemSchema = z.object({
  briefId: id,
  creatorId: id,
  kind: z.enum(['late', 'lost', 'damaged']),
  note: z.string().trim().max(500, 'Keep the note under 500 characters.'),
  extra: days,
});

/** The product is late, lost or damaged: send it again, and the dates move. */
export async function reportProductProblem(input: z.input<typeof problemSchema>): Promise<ActionResult> {
  const parsed = problemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const v = parsed.data;
  const r = await runner(v.briefId);
  if ('refusal' in r) return r.refusal!;
  const { error } = await r.admin
    .from('brief_creators')
    .update({
      product_problem: v.kind,
      product_problem_note: v.note || null,
      product_problem_at: new Date().toISOString(),
      // Lost or damaged goes out again. A late one is still on its way.
      ...(v.kind === 'late' ? {} : { shipping_status: 'not_shipped' as const, shipping_tracking: null, shipped_at: null, delivered_at: null }),
    })
    .eq('brief_id', v.briefId)
    .eq('creator_id', v.creatorId);
  if (error) return { ok: false, message: dbMessage(error, 'Could not save that.') };
  const problem = await addExtraDays(r.admin, v.briefId, v.creatorId, v.extra);
  if (problem) return { ok: false, message: problem };
  await logBriefEvent({ briefId: v.briefId, creatorId: v.creatorId, actor: r.session.email, summary: `Product ${v.kind}${v.note ? `: "${v.note}"` : ''}, ${v.extra} more days` });
  await tellCreator(r.admin, v.briefId, v.creatorId, 'About your product', v.kind === 'late' ? 'Your product is running late.' : `Your product was ${v.kind}, so BCN is sending another.`, `Your dates moved by ${v.extra} days.`);
  await refresh(r.admin, v.briefId);
  return { ok: true, message: v.kind === 'late' ? 'Marked late. Dates moved and the creator is told.' : 'Marked. Ship it again; dates moved and the creator is told.' };
}

async function videoOf(admin: Admin, deliverableId: string) {
  const { data } = await admin.from('deliverables').select('*').eq('id', deliverableId).eq('type', 'video').maybeSingle();
  return data;
}

/** Two rounds are used: BCN allows one more. */
export async function allowOneMoreRound(deliverableId: string): Promise<ActionResult> {
  if (!id.safeParse(deliverableId).success) return { ok: false, message: 'That video was not found.' };
  const video = await videoOf(createAdminClient(), deliverableId);
  if (!video) return { ok: false, message: 'That video was not found.' };
  const r = await runner(video.brief_id);
  if ('refusal' in r) return r.refusal!;
  if (video.extra_round_allowed) return { ok: false, message: 'One more round is already allowed.' };
  const { error } = await r.admin.from('deliverables').update({ extra_round_allowed: true }).eq('id', deliverableId);
  if (error) return { ok: false, message: dbMessage(error, 'Could not save that.') };
  await logBriefEvent({ briefId: video.brief_id, creatorId: video.creator_id, actor: r.session.email, summary: 'Allowed one more round of changes' });
  await refresh(r.admin, video.brief_id);
  return { ok: true, message: 'One more round allowed. Now say what to change.' };
}

/** A brand comment after approval that needs a change: it goes back to the creator, and pays. */
export async function openPaidRevision(deliverableId: string, fee: number | string, note: string): Promise<ActionResult> {
  const parsed = z.object({ deliverableId: id, fee: money, note: z.string().trim().min(5, 'Say what to change.').max(2000) }).safeParse({ deliverableId, fee, note });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const v = parsed.data;
  const video = await videoOf(createAdminClient(), v.deliverableId);
  if (!video) return { ok: false, message: 'That video was not found.' };
  const r = await runner(video.brief_id);
  if ('refusal' in r) return r.refusal!;
  const { error } = await r.admin.rpc('open_paid_revision', { p_deliverable: v.deliverableId, p_fee: v.fee, p_note: v.note, p_actor: r.session.email });
  if (error) return { ok: false, message: dbMessage(error, 'Could not open the revision.') };
  await r.admin.from('video_comments').update({ dismissed_at: new Date().toISOString() }).eq('deliverable_id', v.deliverableId).eq('author', 'brand');
  await logBriefEvent({ briefId: video.brief_id, creatorId: video.creator_id, actor: r.session.email, summary: `Opened a paid revision of ${inr(v.fee)}: "${v.note}"` });
  await tellCreator(r.admin, video.brief_id, video.creator_id, 'A paid change to your video', `BCN asks for one more change and pays ${inr(v.fee)} for it.`, 'Read the note on your work and send a new link.');
  await refresh(r.admin, video.brief_id);
  return { ok: true, message: `Sent back as a paid revision of ${inr(v.fee)}. The creator is emailed.` };
}

/** BCN decides a brand comment after approval needs nothing. */
export async function ignoreBrandComments(deliverableId: string): Promise<ActionResult> {
  if (!id.safeParse(deliverableId).success) return { ok: false, message: 'That video was not found.' };
  const video = await videoOf(createAdminClient(), deliverableId);
  if (!video) return { ok: false, message: 'That video was not found.' };
  const r = await runner(video.brief_id);
  if ('refusal' in r) return r.refusal!;
  const { error } = await r.admin.from('video_comments').update({ dismissed_at: new Date().toISOString() }).eq('deliverable_id', deliverableId).eq('author', 'brand');
  if (error) return { ok: false, message: dbMessage(error, 'Could not save that.') };
  await refresh(r.admin, video.brief_id);
  return { ok: true, message: 'Left as it is.' };
}

const extensionSchema = z.object({
  briefId: id,
  creatorId: id,
  months: z.coerce.number().refine((n) => [1, 3, 6, 12].includes(n), 'Pick 1, 3, 6 or 12 months.'),
  fee: money,
});

/** Ad rights for longer: the creator agrees to it, then it is paid. */
export async function proposeAdRightsExtension(input: z.input<typeof extensionSchema>): Promise<ActionResult> {
  const parsed = extensionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const v = parsed.data;
  // Ad rights often run on after the campaign has closed, so an ended campaign is allowed here.
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const admin = createAdminClient();
  { const denied = await runnerDeniedForBrief(admin, session, v.briefId); if (denied) return denied; }
  const { error } = await admin.from('ad_rights_extensions').insert({ brief_id: v.briefId, creator_id: v.creatorId, months: v.months, fee: v.fee, proposed_by: session.email });
  if (error) return { ok: false, message: error.code === '23505' ? 'One extension is already waiting for their answer.' : dbMessage(error, 'Could not send the extension.') };
  await logBriefEvent({ briefId: v.briefId, creatorId: v.creatorId, actor: session.email, summary: `Offered to extend ad rights by ${v.months} months for ${inr(v.fee)}` });
  await tellCreator(admin, v.briefId, v.creatorId, 'Extend your ad rights?', `BCN would like ${v.months} more month${v.months === 1 ? '' : 's'} of ad rights, for ${inr(v.fee)}.`, 'Open Earnings to accept or decline.');
  await refresh(admin, v.briefId);
  return { ok: true, message: 'Sent. The creator accepts or declines.' };
}

export async function withdrawAdRightsExtension(extensionId: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!id.safeParse(extensionId).success) return { ok: false, message: 'That extension was not found.' };
  const admin = createAdminClient();
  const { data: ext } = await admin.from('ad_rights_extensions').select('brief_id').eq('id', extensionId).maybeSingle();
  if (!ext) return { ok: false, message: 'That extension was not found.' };
  { const denied = await runnerDeniedForBrief(admin, session, ext.brief_id); if (denied) return denied; }
  const { error } = await admin.from('ad_rights_extensions').update({ state: 'withdrawn', answered_at: new Date().toISOString() }).eq('id', extensionId).eq('state', 'proposed');
  if (error) return { ok: false, message: dbMessage(error, 'Could not withdraw it.') };
  await refresh(admin, ext.brief_id);
  return { ok: true, message: 'Withdrawn.' };
}

const paymentSchema = z.object({
  extensionId: id,
  paidOn: z.string().refine(isRealDate, 'Pick the date it was paid.').refine((d) => d <= todayIST(), 'The payment date can’t be in the future.'),
  reference: z.string().trim().min(4, 'Enter the UTR from the bank.').max(64).regex(/^[A-Za-z0-9 -]+$/, 'A UTR is letters and numbers.'),
});

export async function recordExtensionPayment(input: z.input<typeof paymentSchema>): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  { const denied = financeDenied(session); if (denied) return denied; }
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const v = parsed.data;
  const admin = createAdminClient();
  const { data: ext, error } = await admin
    .from('ad_rights_extensions')
    .update({ paid_on: v.paidOn, reference: v.reference.replace(/\s+/g, ' '), recorded_by: session.email })
    .eq('id', v.extensionId)
    .select('brief_id, creator_id, fee')
    .maybeSingle();
  if (error || !ext) return { ok: false, message: error ? dbMessage(error, 'Could not record the payment.') : 'That extension was not found.' };
  await tellCreator(admin, ext.brief_id, ext.creator_id, 'Your ad rights extension is paid', `${inr(ext.fee)} paid by bank transfer, UTR ${v.reference}.`, 'It is on your Earnings page.');
  await refresh(admin, ext.brief_id);
  revalidatePath(ROUTES.admin.payments);
  return { ok: true, message: 'Marked as paid. The creator is emailed the UTR.' };
}

/** The creator's yes or no: this is the new small agreement. */
export async function answerAdRightsExtension(extensionId: string, accept: boolean): Promise<ActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };
  if (!id.safeParse(extensionId).success) return { ok: false, message: 'That offer was not found.' };
  const admin = createAdminClient();
  const { data: ext, error } = await admin
    .from('ad_rights_extensions')
    .update({ state: accept ? 'accepted' : 'declined', answered_at: new Date().toISOString() })
    .eq('id', extensionId)
    .eq('creator_id', creator.id)
    .eq('state', 'proposed')
    .select('brief_id, months, fee')
    .maybeSingle();
  if (error) return failed('offer', 'We couldn’t save your answer. Try again.', error);
  if (!ext) return { ok: false, message: 'That offer is no longer open.' };
  const { data: brief } = await admin.from('briefs').select('title, campaign_id').eq('id', ext.brief_id).maybeSingle();
  await logBriefEvent({ briefId: ext.brief_id, creatorId: creator.id, actor: creator.full_name, summary: `${creator.full_name} ${accept ? 'agreed to' : 'declined'} ${ext.months} more months of ad rights for ${inr(ext.fee)}` });
  await notifyTeam({ title: `${creator.full_name} ${accept ? 'agreed to' : 'declined'} the ad rights extension for ${brief?.title ?? 'a brief'}`, link: await adminLink(`${ROUTES.admin.campaigns}/${brief?.campaign_id}`) });
  revalidatePath(ROUTES.creator.earnings);
  revalidatePath(ROUTES.admin.inbox);
  return { ok: true, message: accept ? `Agreed. BCN pays ${inr(ext.fee)} by bank transfer.` : 'Declined. Nothing changes.' };
}

/** A dropped creator's product came back. */
export async function markDroppedProductReturned(campaignId: string, creatorId: string): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!id.safeParse(campaignId).success || !id.safeParse(creatorId).success) return { ok: false, message: 'That creator was not found.' };
  const admin = createAdminClient();
  { const denied = await runnerDenied(admin, session, campaignId); if (denied) return denied; }
  const { error } = await admin.from('campaign_creators').update({ product_returned_at: new Date().toISOString() }).eq('campaign_id', campaignId).eq('creator_id', creatorId).eq('product_to_return', true);
  if (error) return { ok: false, message: dbMessage(error, 'Could not save that.') };
  revalidatePath(`${ROUTES.admin.campaigns}/${campaignId}`);
  revalidatePath(ROUTES.admin.inbox);
  return { ok: true, message: 'Marked as returned.' };
}
