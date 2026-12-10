import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import type { getAdminSession } from '@/lib/admin/guard';
import { can, canRunCampaign } from '@/lib/permissions';

/**
 * Who may change what, checked on the server before any state change.
 * Each returns null when allowed, or the refusal to hand back to the caller.
 */
type Refusal = { ok: false; message: string };
export type Session = NonNullable<Awaited<ReturnType<typeof getAdminSession>>>;
const NOT_YOURS: Refusal = { ok: false, message: 'Only the campaign’s owner or a Super Admin can do this.' };


/** Owner or Super Admin only: every change to a campaign's work goes through this. */
export async function runnerDenied(admin: ReturnType<typeof createAdminClient>, session: Session, campaignId: string | null | undefined): Promise<Refusal | null> {
  const { data } = campaignId ? await admin.from('campaigns').select('owner_email').eq('id', campaignId).maybeSingle() : { data: null };
  if (!data) return { ok: false, message: 'That campaign no longer exists.' };
  return canRunCampaign(session.role, session.email, { ownerId: data.owner_email ?? null }) ? null : NOT_YOURS;
}

export async function runnerDeniedForBrief(admin: ReturnType<typeof createAdminClient>, session: Session, briefId: string): Promise<Refusal | null> {
  const { data } = await admin.from('briefs').select('campaign_id').eq('id', briefId).maybeSingle();
  if (!data) return { ok: false, message: 'Brief not found.' };
  return runnerDenied(admin, session, data.campaign_id);
}

/** Recording or returning money is for Super Admin and Finance + HR only. */
export function financeDenied(session: Session): Refusal | null {
  return can(session.role, 'payments.record') ? null : { ok: false, message: 'Only Super Admins and Finance + HR can do this.' };
}

