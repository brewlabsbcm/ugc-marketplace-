'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorContact } from '@/lib/data/admin';
import { sendEmail } from '@/lib/email';
import { mouReadyEmail, productShippedEmail, campaignCompletedEmail, paymentCompletedEmail } from '@/lib/emails/creator';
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
  if (!contact) return;
  const { subject, html } = build(contact.fullName, brief.data?.title ?? 'your campaign');
  await sendEmail(contact.email, subject, html);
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
  return { ok: true, message: 'MOU marked as sent.' };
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
  return { ok: true, message: 'Payment marked complete.' };
}
