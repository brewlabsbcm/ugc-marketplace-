'use server';

import { failed } from '@/lib/health/events';
import { deadlineProblem, todayIST } from '@/lib/dates';
import { dealState } from '@/lib/data/dealState';
import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { runnerDeniedForBrief } from '@/lib/admin/runner';
import { canSendAgreement, canStartProduct, type JourneyState } from '@/lib/domain/journey';
import { isUuid } from '@/lib/validation/uuid';
import { getCreatorContact } from '@/lib/data/admin';
import { queueEmail } from '@/lib/email';
import { logBriefEvent } from '@/lib/activity';
import { isMissingSchema, NEEDS_0042 } from '@/lib/data/schemaGuard';
import {
  mouReadyEmail,
  productShippedEmail,
  campaignCompletedEmail,
} from '@/lib/emails/creator';
import { checkAgreementFile, storeAgreementFile } from '@/lib/agreements';
import { setAutoDueDate } from '@/lib/data/autoDue';
import { shareBriefScript } from '@/lib/data/scripts';
import { formatDate } from '@/lib/utils';
import { isHttpUrl } from '@/lib/safeUrl';
import { ROUTES } from '@/lib/routes';
import type { ShippingStatus } from '@/lib/types';
import type { Database } from '@/lib/database.types';

async function notifyCreator(
  admin: ReturnType<typeof createAdminClient>,
  briefId: string,
  creatorId: string,
  build: (fullName: string, briefTitle: string) => { subject: string; html: string }
) {
  const [contact, brief] = await Promise.all([
    getCreatorContact(admin, creatorId),
    admin.from('briefs').select('title').eq('id', briefId).maybeSingle(),
  ]);
  if (!contact?.email) return;
  const { subject, html } = build(contact.fullName, brief.data?.title ?? 'your campaign');
  queueEmail(contact.email, subject, html, { context: { briefId, creatorId } });
}

type BriefCreatorUpdate = Database['public']['Tables']['brief_creators']['Update'];

export interface JourneyActionResult {
  ok: boolean;
  message: string;
}

/**
 * The campaign-lifecycle stages that happen outside the platform:
 * commercials, MOU, shipping, finalization. Every action here just stamps a
 * field on brief_creators via the service role; there's no brand-facing
 * counterpart because these are things admin records happened (an email
 * went out, a courier picked up a package), not something anyone reviews
 * in-app. See the 2026-09-09 entry in DECISIONS.md and migration 0014.
 */

function revalidateBrief(brandId: string, briefId: string) {
  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
}

/**
 * The step-order gates of lib/domain/journey.ts, read from the database for
 * one creator on one brief. Used before the agreement is sent and before
 * product shipping starts, so nothing unlocks early.
 */
async function journeyGate(
  admin: ReturnType<typeof createAdminClient>,
  briefId: string,
  creatorId: string,
  step: 'send_agreement' | 'start_product'
): Promise<{ ok: true } | { ok: false; message: string }> {
  const [{ data: deal }, { data: link }, { data: brief }] = await Promise.all([
    admin.from('brief_creator_tracking').select('offer_state').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle(),
    admin.from('brief_creators').select('mou_received_at').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle(),
    admin.from('briefs').select('campaign_id, product_needed').eq('id', briefId).maybeSingle(),
  ]);
  const { data: agreement } = brief?.campaign_id
    ? await admin.from('campaign_creators').select('dropped_at').eq('campaign_id', brief.campaign_id).eq('creator_id', creatorId).maybeSingle()
    : { data: null };
  const state: JourneyState = {
    offer: deal?.offer_state === 'accepted' ? 'accepted' : 'open',
    agreementSent: true,
    agreementSigned: Boolean(link?.mou_received_at),
    agreementChecked: Boolean(link?.mou_received_at),
    dropped: Boolean(agreement?.dropped_at),
    needsProduct: Boolean(brief?.product_needed),
    productDelivered: false,
    scriptReady: false,
    scriptNeedsBrand: false,
    scriptBrandApproved: false,
    videosTotal: 0,
    videosApproved: 0,
    bankDetailsOnFile: false,
    invoiceSent: false,
    paid: false,
  };
  const gate = step === 'send_agreement' ? canSendAgreement(state) : canStartProduct(state);
  return gate.open ? { ok: true } : { ok: false, message: gate.reason };
}

/** Records a journey step on the brief's timeline, with the creator's name. */
async function logStep(
  admin: ReturnType<typeof createAdminClient>,
  briefId: string,
  creatorId: string,
  actor: string,
  summary: (name: string) => string
) {
  const { data } = await admin.from('creators').select('full_name').eq('id', creatorId).maybeSingle();
  await logBriefEvent({ briefId, creatorId, actor, summary: summary(data?.full_name ?? 'a creator') });
}

export async function sendMou(
  briefId: string,
  creatorId: string,
  brandId: string,
  mouLink: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  { const denied = await runnerDeniedForBrief(createAdminClient(), session, briefId); if (denied) return denied; }
  { const gate = await journeyGate(createAdminClient(), briefId, creatorId, 'send_agreement'); if (!gate.ok) return gate; }

  const trimmedLink = mouLink.trim() || null;
  if (trimmedLink && (!isHttpUrl(trimmedLink) || trimmedLink.length > 1000)) return { ok: false, message: 'Paste the full link, starting with https://' };

  const admin = createAdminClient();
  const { data: before } = await admin
    .from('brief_creators')
    .select('mou_sent_at')
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .maybeSingle();
  // A link replaces whatever was sent before: an uploaded PDF, and any
  // signed copy of it, which no longer matches what they're signing.
  const { data: updated, error } = await admin
    .from('brief_creators')
    .update({
      mou_link: trimmedLink,
      mou_sent_at: new Date().toISOString(),
      ...(trimmedLink
        ? { mou_file_path: null, signed_mou_path: null, signed_mou_uploaded_at: null, signed_mou_feedback: null }
        : {}),
    })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .is('mou_received_at', null)
    .select('creator_id');

  if (error) return failed('journey', 'Could not record the agreement as sent.', error);
  if (!updated?.length) return { ok: false, message: 'Their agreement is already signed and accepted.' };

  if (trimmedLink) {
    await notifyCreator(admin, briefId, creatorId, mouReadyEmail);
  }

  revalidateBrief(brandId, briefId);
  revalidatePath(ROUTES.creator.briefs);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) =>
    before?.mou_sent_at ? `Changed ${n}'s agreement to a link` : `Sent the agreement to ${n}`
  );
  return { ok: true, message: before?.mou_sent_at ? 'Agreement updated. The creator has been emailed.' : 'Agreement sent.' };
}

/**
 * Uploads the campaign agreement PDF for one creator and sends it: the
 * creator downloads it, signs it and uploads the signed copy (see
 * uploadSignedAgreement). Replacing the file starts that over, so any
 * signed copy of the old one is cleared. FormData: briefId, creatorId,
 * brandId, file.
 */
export async function uploadAgreement(formData: FormData): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

  const briefId = String(formData.get('briefId') ?? '');
  const creatorId = String(formData.get('creatorId') ?? '');
  const brandId = String(formData.get('brandId') ?? '');
  if (!isUuid(briefId) || !isUuid(creatorId)) return { ok: false, message: 'That creator or brief was not found.' };
  { const denied = await runnerDeniedForBrief(createAdminClient(), session, briefId); if (denied) return denied; }
  { const gate = await journeyGate(createAdminClient(), briefId, creatorId, 'send_agreement'); if (!gate.ok) return gate; }
  const checked = await checkAgreementFile(formData.get('file'), 'agreement');
  if (!checked.ok) return checked;

  const admin = createAdminClient();
  const path = await storeAgreementFile(admin, briefId, creatorId, 'agreement', checked.file, checked.ext);
  if (!path) return { ok: false, message: 'Could not upload the agreement. Try again.' };

  const { error } = await admin
    .from('brief_creators')
    .update({
      mou_file_path: path,
      mou_link: null,
      mou_sent_at: new Date().toISOString(),
      signed_mou_path: null,
      signed_mou_uploaded_at: null,
      signed_mou_feedback: null,
    })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .is('mou_received_at', null);
  if (error) return failed('journey', 'Could not record the agreement as sent.', error);

  await notifyCreator(admin, briefId, creatorId, mouReadyEmail);
  revalidateBrief(brandId, briefId);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Uploaded and sent the agreement to ${n}`);
  return { ok: true, message: 'Agreement sent to the creator.' };
}

/** Once the agreement is signed the creator is locked in for the campaign:
 *  `finalized_at` used to be its own "Mark finalized" click straight after,
 *  so it's stamped here instead (only if it isn't set already). */
async function finalizeIfNeeded(admin: ReturnType<typeof createAdminClient>, briefId: string, creatorId: string) {
  await admin
    .from('brief_creators')
    .update({ finalized_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .is('finalized_at', null);
}

/** Accepts the creator's signed copy: the agreement is done and their
 *  script step opens, exactly as marking it received does. */
export async function acceptSignedAgreement(
  briefId: string,
  creatorId: string,
  brandId: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  { const denied = await runnerDeniedForBrief(createAdminClient(), session, briefId); if (denied) return denied; }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('brief_creators')
    .update({ mou_received_at: new Date().toISOString(), signed_mou_feedback: null })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .not('signed_mou_path', 'is', null)
    .select('brief_id');
  if (error || !data?.length) return { ok: false, message: 'Could not accept the signed agreement.' };
  await finalizeIfNeeded(admin, briefId, creatorId);
  const scripted = await shareBriefScript(briefId, creatorId, session.email);

  revalidateBrief(brandId, briefId);
  revalidatePath(ROUTES.creator.briefs);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Accepted ${n}'s signed agreement`);
  return { ok: true, message: scripted ? 'Agreement accepted and the script shared.' : 'Agreement accepted.' };
}

/** Sends the signed copy back with a note (wrong page, unsigned, unreadable)
 *  and asks the creator to upload it again. */
export async function requestNewSignedAgreement(
  briefId: string,
  creatorId: string,
  brandId: string,
  note: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  { const denied = await runnerDeniedForBrief(createAdminClient(), session, briefId); if (denied) return denied; }
  const trimmed = note.trim();
  if (!trimmed) return { ok: false, message: 'Say what needs fixing, so the creator knows.' };
  if (trimmed.length > 1000) return { ok: false, message: 'Keep the note under 1,000 characters.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({ signed_mou_uploaded_at: null, signed_mou_feedback: trimmed })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .is('mou_received_at', null);
  if (error) return failed('journey', 'Could not send that back.', error);

  // No email: the note shows on the creator's dashboard (DECISIONS.md 2026-11-12).
  revalidateBrief(brandId, briefId);
  revalidatePath(ROUTES.creator.briefs);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Asked ${n} for a new signed copy`);
  return { ok: true, message: 'Asked the creator for a new signed copy.' };
}

export async function receiveMou(briefId: string, creatorId: string, brandId: string): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  { const denied = await runnerDeniedForBrief(createAdminClient(), session, briefId); if (denied) return denied; }

  const admin = createAdminClient();
  const { data: received, error } = await admin
    .from('brief_creators')
    .update({ mou_received_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .eq('decision', 'accepted')
    .is('mou_received_at', null)
    .select('creator_id');

  if (error) return failed('journey', 'Could not record the agreement as signed.', error);
  if (!received?.length) return { ok: false, message: 'They haven’t agreed to this brief yet, or their agreement is already signed.' };
  await finalizeIfNeeded(admin, briefId, creatorId);
  await shareBriefScript(briefId, creatorId, session.email);
  revalidateBrief(brandId, briefId);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Marked ${n}'s agreement as signed`);
  return { ok: true, message: 'Agreement recorded as signed.' };
}

export async function updateShipping(
  briefId: string,
  creatorId: string,
  brandId: string,
  status: ShippingStatus,
  tracking: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  { const denied = await runnerDeniedForBrief(createAdminClient(), session, briefId); if (denied) return denied; }
  if (!['not_shipped', 'shipped', 'delivered'].includes(status)) return { ok: false, message: 'Pick a shipping status.' };
  if (tracking.trim().length > 200) return { ok: false, message: 'Keep the tracking details under 200 characters.' };
  if (status !== 'not_shipped') {
    const gate = await journeyGate(createAdminClient(), briefId, creatorId, 'start_product');
    if (!gate.ok) return gate;
  }

  const now = new Date().toISOString();
  const patch: BriefCreatorUpdate = { shipping_status: status, shipping_tracking: tracking.trim() || null };
  if (status === 'shipped') patch.shipped_at = now;
  if (status === 'delivered') patch.delivered_at = now;
  const { error: clearError } = status === 'delivered' ? await createAdminClient().from('brief_creators').update({ product_problem: null, product_problem_note: null, product_problem_at: null }).eq('brief_id', briefId).eq('creator_id', creatorId) : { error: null };
  if (clearError && !isMissingSchema(clearError)) return failed('journey', 'Could not update shipping.', clearError);

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update(patch)
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return failed('journey', 'Could not update shipping.', error);

  if (status === 'shipped') {
    await notifyCreator(admin, briefId, creatorId, productShippedEmail);
  }

  await logStep(admin, briefId, creatorId, session.email, (n) => `Set ${n}'s shipping to ${status.replace(/_/g, ' ')}`);

  // The clock starts when the product arrives: the video is due the
  // creator's turnaround after today.
  let message = 'Shipping updated.';
  if (status === 'delivered') {
    const due = await setAutoDueDate(admin, briefId, creatorId, { onlyIfEmpty: false });
    if (due) {
      message = `Marked delivered. Video due ${formatDate(due.date)} (${due.days} days).`;
      await logStep(admin, briefId, creatorId, 'Automatic', (n) => `Set ${n}'s video due date to ${due.date}, ${due.days} days after delivery`);
    }
    revalidatePath(ROUTES.creator.briefs);
  }

  revalidateBrief(brandId, briefId);
  return { ok: true, message };
}

export async function markCreatorCompleted(
  briefId: string,
  creatorId: string,
  brandId: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  { const denied = await runnerDeniedForBrief(createAdminClient(), session, briefId); if (denied) return denied; }

  // "Done" tells the creator the work is finished: every video they owe has to be approved first.
  const state = await dealState(briefId, creatorId);
  if (state.agreed && !state.approvedAll) {
    return { ok: false, message: `${state.approved} of ${state.owed} of their deliverables are approved so far.` };
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({ completed_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return failed('journey', 'Could not mark this creator complete.', error);

  await notifyCreator(admin, briefId, creatorId, campaignCompletedEmail);

  revalidateBrief(brandId, briefId);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Marked ${n} as completed`);
  return { ok: true, message: 'Marked complete.' };
}

/** Takes back "Mark creator completed", e.g. when it was clicked too
 *  early. Not once they've been paid. The creator isn't emailed again. */
export async function undoCreatorCompleted(
  briefId: string,
  creatorId: string,
  brandId: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  { const denied = await runnerDeniedForBrief(createAdminClient(), session, briefId); if (denied) return denied; }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('brief_creators')
    .update({ completed_at: null })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .is('payment_completed_at', null)
    .select('creator_id');
  if (error) return failed('journey', 'Could not undo that.', error);
  if (!data?.length) return { ok: false, message: 'They have already been paid, so this can no longer be undone.' };

  revalidateBrief(brandId, briefId);
  revalidatePath(ROUTES.creator.briefs);
  await logStep(admin, briefId, creatorId, session.email, (n) => `Undid marking ${n} as completed`);
  return { ok: true, message: 'Undone. They are no longer marked completed.' };
}

/** When this creator's video is due (migration 0042). Defaults from the
 *  brief's deadline when they're added; empty clears it. Shown to the
 *  creator on their campaign, and overdue ones come up in admin's Inbox. */
export async function setVideoDueDate(
  briefId: string,
  creatorId: string,
  brandId: string,
  dueDate: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  { const denied = await runnerDeniedForBrief(createAdminClient(), session, briefId); if (denied) return denied; }
  const admin = createAdminClient();
  const [{ data: link }, { data: brief }] = await Promise.all([
    admin.from('brief_creators').select('video_due_date').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle(),
    admin.from('briefs').select('campaign_id').eq('id', briefId).maybeSingle(),
  ]);
  if (!link || !brief) return { ok: false, message: 'This creator is no longer on the brief.' };
  const { data: campaign } = await admin.from('campaigns').select('due_on').eq('id', brief.campaign_id).maybeSingle();
  const late = deadlineProblem(dueDate, 'The due date', link.video_due_date) ?? (campaign?.due_on && campaign.due_on >= todayIST() && dueDate > campaign.due_on ? `The campaign is due on ${formatDate(campaign.due_on)}, so a creator can’t be due later.` : null);
  if (late) return { ok: false, message: late };
  const { error } = await admin
    .from('brief_creators')
    .update({ video_due_date: dueDate || null })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);
  if (isMissingSchema(error)) return { ok: false, message: NEEDS_0042 };
  if (error) return error.code === '23514' ? { ok: false, message: error.message } : failed('journey', 'Could not set the due date.', error);

  await logStep(admin, briefId, creatorId, session.email, (n) =>
    dueDate ? `Set ${n}'s video due date to ${dueDate}` : `Cleared ${n}'s video due date`
  );
  revalidateBrief(brandId, briefId);
  revalidatePath(ROUTES.creator.briefs);
  return { ok: true, message: dueDate ? 'Due date set.' : 'Due date cleared.' };
}
