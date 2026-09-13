'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { ROUTES } from '@/lib/routes';
import type { ShippingStatus } from '@/lib/types';
import type { Database } from '@/lib/database.types';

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

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({ mou_link: mouLink.trim() || null, mou_sent_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return { ok: false, message: 'Could not record the MOU as sent.' };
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
  revalidateBrief(brandId, briefId);
  return { ok: true, message: 'Marked complete.' };
}
