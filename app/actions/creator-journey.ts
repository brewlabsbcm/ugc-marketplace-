'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentCreator } from '@/lib/data/creator';
import { ROUTES } from '@/lib/routes';

export interface AcceptMouResult {
  ok: boolean;
  message: string;
}

/**
 * The creator's own half of the per-brief Campaign Agreement (brief_creators.
 * mou_*) — previously the only way this ever moved forward was off-platform:
 * admin emails a link, the creator is told to sign it and email a copy back,
 * and admin eventually notices and clicks "Mark received" (app/actions/
 * journey.ts). This gives the creator a real on-platform action instead,
 * same shape as the platform-wide Creator Agreement (app/actions/agreement.ts)
 * — click to accept, recorded immediately, no email round-trip required to
 * unlock the script/video steps. Admin's own "Mark sent"/"Mark received"
 * controls are untouched; either side can still set mou_received_at, this
 * just means the creator no longer has to wait on admin to notice an inbox.
 *
 * Uses the service-role client (like journey.ts) rather than RLS, since
 * brief_creators was never given creator-write policies — the ownership
 * check is done here in code instead, scoped to the caller's own creator_id.
 */
export async function acceptMou(briefId: string): Promise<AcceptMouResult> {
  const creator = await getCurrentCreator();
  if (!creator) return { ok: false, message: 'Your session has expired — please log in again.' };

  const admin = createAdminClient();

  const { data: row, error: fetchError } = await admin
    .from('brief_creators')
    .select('mou_sent_at, mou_received_at')
    .eq('brief_id', briefId)
    .eq('creator_id', creator.id)
    .maybeSingle();

  if (fetchError || !row) return { ok: false, message: 'Could not find this agreement.' };
  if (!row.mou_sent_at) return { ok: false, message: "This isn't ready to sign yet." };
  if (row.mou_received_at) return { ok: true, message: 'Already signed.' };

  const { error } = await admin
    .from('brief_creators')
    .update({ mou_received_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('creator_id', creator.id);

  if (error) return { ok: false, message: 'Could not record your signature — try again.' };

  revalidatePath(ROUTES.creator.briefs);
  return { ok: true, message: 'Signed.' };
}
