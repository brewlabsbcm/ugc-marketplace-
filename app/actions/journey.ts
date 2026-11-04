'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorContact } from '@/lib/data/admin';
import { sendEmail } from '@/lib/email';
import { logBriefEvent } from '@/lib/activity';
import { isMissingSchema, NEEDS_0042 } from '@/lib/data/schemaGuard';
import {
  mouReadyEmail,
  signedAgreementAgainEmail,
  productShippedEmail,
  campaignCompletedEmail,
  paymentCompletedEmail,
} from '@/lib/emails/creator';
import { checkAgreementFile, storeAgreementFile } from '@/lib/agreements';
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
  await sendEmail(contact.email, subject, html, { context: { briefId, creatorId } });
}

type BriefCreatorUpdate = Database['public']['Tables']['brief_creators']['Update'];

export interface JourneyActionResult {
  ok: boolean;
  message: string;
}

/**
 * The campaign-lifecycle stages that happen outside the platform —
 * commercials, MOU, shipping, finalization. Every action here just stamps a
 * field on brief_creators via the service role; there's no brand-facing
 * counterpart because these are things admin records happened (an email
 * went out, a courier picked up a package), not something anyone reviews
 * in-app. See the 2026-09-09 entry in DECISIONS.md and migration 0014.
 */

function revalidateBrief(brandId: string, briefId: string) {
  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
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

export async function recordCommercials(
  briefId: string,
  creatorId: string,
  brandId: string,
  rate: string,
  notes: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({
      commercial_rate: rate.trim() || null,
      commercial_notes: notes.trim() || null,
      commercials_agreed_at: new Date().toISOString(),
    })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return { ok: false, message: 'Could not save commercials.' };
  revalidateBrief(brandId, briefId);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Recorded terms with ${n}${rate.trim() ? ` (${rate.trim()})` : ''}`);
  return { ok: true, message: 'Commercials recorded.' };
}

export async function sendMou(
  briefId: string,
  creatorId: string,
  brandId: string,
  mouLink: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const trimmedLink = mouLink.trim() || null;
  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({ mou_link: trimmedLink, mou_sent_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return { ok: false, message: 'Could not record the MOU as sent.' };

  if (trimmedLink) {
    await notifyCreator(admin, briefId, creatorId, (fullName, briefTitle) =>
      mouReadyEmail(fullName, briefTitle, trimmedLink)
    );
  }

  revalidateBrief(brandId, briefId);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Sent the agreement to ${n}`);
  return { ok: true, message: 'MOU marked as sent.' };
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
  if (!session) return { ok: false, message: 'Not permitted.' };

  const briefId = String(formData.get('briefId') ?? '');
  const creatorId = String(formData.get('creatorId') ?? '');
  const brandId = String(formData.get('brandId') ?? '');
  const checked = checkAgreementFile(formData.get('file'), 'agreement');
  if (!checked.ok) return checked;

  const admin = createAdminClient();
  const path = await storeAgreementFile(admin, briefId, creatorId, 'agreement', checked.file, checked.ext);
  if (!path) return { ok: false, message: 'Could not upload the agreement. Try again.' };

  const { error } = await admin
    .from('brief_creators')
    .update({
      mou_file_path: path,
      mou_sent_at: new Date().toISOString(),
      signed_mou_path: null,
      signed_mou_uploaded_at: null,
      signed_mou_feedback: null,
    })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .is('mou_received_at', null);
  if (error) return { ok: false, message: 'Could not record the agreement as sent.' };

  await notifyCreator(admin, briefId, creatorId, (fullName, briefTitle) => mouReadyEmail(fullName, briefTitle, null));
  revalidateBrief(brandId, briefId);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Uploaded and sent the agreement to ${n}`);
  return { ok: true, message: 'Agreement sent to the creator.' };
}

/** Accepts the creator's signed copy: the agreement is done and their
 *  script step opens, exactly as marking it received does. */
export async function acceptSignedAgreement(
  briefId: string,
  creatorId: string,
  brandId: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('brief_creators')
    .update({ mou_received_at: new Date().toISOString(), signed_mou_feedback: null })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .not('signed_mou_path', 'is', null)
    .select('brief_id');
  if (error || !data?.length) return { ok: false, message: 'Could not accept the signed agreement.' };

  revalidateBrief(brandId, briefId);
  revalidatePath(ROUTES.creator.briefs);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Accepted ${n}'s signed agreement`);
  return { ok: true, message: 'Signed agreement accepted.' };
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
  if (!session) return { ok: false, message: 'Not permitted.' };
  const trimmed = note.trim();
  if (!trimmed) return { ok: false, message: 'Say what needs fixing, so the creator knows.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({ signed_mou_uploaded_at: null, signed_mou_feedback: trimmed })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .is('mou_received_at', null);
  if (error) return { ok: false, message: 'Could not send that back.' };

  await notifyCreator(admin, briefId, creatorId, (fullName, briefTitle) =>
    signedAgreementAgainEmail(fullName, briefTitle, trimmed)
  );
  revalidateBrief(brandId, briefId);
  revalidatePath(ROUTES.creator.briefs);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Asked ${n} for a new signed copy`);
  return { ok: true, message: 'Asked the creator for a new signed copy.' };
}

export async function receiveMou(briefId: string, creatorId: string, brandId: string): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({ mou_received_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return { ok: false, message: 'Could not record the MOU as received.' };
  revalidateBrief(brandId, briefId);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Marked ${n}'s agreement as signed`);
  return { ok: true, message: 'MOU marked as received.' };
}

export async function finalizeCreator(briefId: string, creatorId: string, brandId: string): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({ finalized_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return { ok: false, message: 'Could not finalize this creator.' };
  revalidateBrief(brandId, briefId);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Finalized ${n}`);
  return { ok: true, message: 'Creator finalized.' };
}

export async function updateShipping(
  briefId: string,
  creatorId: string,
  brandId: string,
  status: ShippingStatus,
  tracking: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const now = new Date().toISOString();
  const patch: BriefCreatorUpdate = { shipping_status: status, shipping_tracking: tracking.trim() || null };
  if (status === 'shipped') patch.shipped_at = now;
  if (status === 'delivered') patch.delivered_at = now;

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update(patch)
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return { ok: false, message: 'Could not update shipping.' };

  if (status === 'shipped') {
    const tracking = patch.shipping_tracking ?? null;
    await notifyCreator(admin, briefId, creatorId, (fullName, briefTitle) =>
      productShippedEmail(fullName, briefTitle, tracking)
    );
  }

  revalidateBrief(brandId, briefId);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Set ${n}'s shipping to ${status.replace(/_/g, ' ')}`);
  return { ok: true, message: 'Shipping updated.' };
}

export async function markCreatorCompleted(
  briefId: string,
  creatorId: string,
  brandId: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({ completed_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return { ok: false, message: 'Could not mark this creator complete.' };

  await notifyCreator(admin, briefId, creatorId, campaignCompletedEmail);

  revalidateBrief(brandId, briefId);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Marked ${n} as completed`);
  return { ok: true, message: 'Marked complete.' };
}

/**
 * The real final step — admin recording that a creator has actually been
 * paid outside the platform. A tracker only: no amount, no method, nothing
 * that resembles the payout-details feature removed in migration 0018.
 */
export async function markPaymentComplete(
  briefId: string,
  creatorId: string,
  brandId: string
): Promise<JourneyActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({ payment_completed_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return { ok: false, message: 'Could not mark payment as complete.' };

  await notifyCreator(admin, briefId, creatorId, paymentCompletedEmail);

  revalidateBrief(brandId, briefId);
  await logStep(createAdminClient(), briefId, creatorId, session.email, (n) => `Marked ${n} as paid`);
  return { ok: true, message: 'Payment marked complete.' };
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
  if (!session) return { ok: false, message: 'Not permitted.' };
  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { ok: false, message: 'Pick a date.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({ video_due_date: dueDate || null })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);
  if (isMissingSchema(error)) return { ok: false, message: NEEDS_0042 };
  if (error) return { ok: false, message: 'Could not set the due date.' };

  await logStep(admin, briefId, creatorId, session.email, (n) =>
    dueDate ? `Set ${n}'s video due date to ${dueDate}` : `Cleared ${n}'s video due date`
  );
  revalidateBrief(brandId, briefId);
  revalidatePath(ROUTES.creator.briefs);
  return { ok: true, message: 'Due date set.' };
}
