'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { getAdminSession } from '@/lib/admin/guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStaffMember } from '@/lib/admin/staff';
import { canForceReassign, canRequestTransfer } from '@/lib/domain/ownership';
import { can } from '@/lib/permissions';
import { ROUTES } from '@/lib/routes';

export interface TransferResult {
  ok: boolean;
  message: string;
}

const idSchema = z.string().uuid();
const emailSchema = z.string().trim().toLowerCase().email();

/** A database rule's own sentence (errcode P0001), else a fallback. */
function ruleMessage(error: { code?: string; message?: string }, fallback: string): string {
  return error.code === 'P0001' && error.message ? error.message : fallback;
}

/**
 * The owner asks someone to take over a campaign. Nothing changes until that
 * person accepts (docs/BCN_PROTOTYPE_PROMPT.md, Campaign ownership). The same
 * checks run again in the database function.
 */
export async function requestCampaignTransfer(campaignId: string, toEmail: string, note?: string): Promise<TransferResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const id = idSchema.safeParse(campaignId);
  const to = emailSchema.safeParse(toEmail);
  if (!id.success || !to.success) return { ok: false, message: 'Pick who should take it over.' };

  const admin = createAdminClient();
  const { data: campaign } = await admin.from('campaigns').select('owner_email').eq('id', id.data).maybeSingle();
  if (!campaign) return { ok: false, message: 'That campaign no longer exists.' };
  const { data: pending } = await admin.from('campaign_transfers').select('id').eq('campaign_id', id.data).eq('state', 'pending').maybeSingle();
  const check = canRequestTransfer(session.email, campaign.owner_email?.toLowerCase() ?? null, to.data, Boolean(pending));
  if (!check.ok) return { ok: false, message: check.reason };
  const target = await getStaffMember(to.data);
  if (!target || !can(target.role, 'campaigns.create')) return { ok: false, message: 'They cannot own campaigns.' };

  const { error } = await admin.rpc('request_campaign_transfer', { p_campaign: id.data, p_actor: session.email, p_to: to.data, p_note: note?.trim().slice(0, 500) || null });
  if (error) return { ok: false, message: ruleMessage(error, 'Could not send the request.') };
  revalidatePath(`${ROUTES.admin.campaigns}/${id.data}`);
  revalidatePath(ROUTES.admin.inbox);
  return { ok: true, message: `Asked ${target.name}. Nothing changes until they accept.` };
}

/** The other person accepts or declines; the sender can cancel. */
export async function answerCampaignTransfer(transferId: string, answer: 'accept' | 'decline' | 'cancel'): Promise<TransferResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!idSchema.safeParse(transferId).success || !['accept', 'decline', 'cancel'].includes(answer)) return { ok: false, message: 'That request is no longer there.' };
  const { error } = await createAdminClient().rpc('answer_campaign_transfer', { p_transfer: transferId, p_actor: session.email, p_answer: answer });
  if (error) return { ok: false, message: ruleMessage(error, 'Could not save your answer.') };
  revalidatePath(ROUTES.admin.campaigns);
  revalidatePath(ROUTES.admin.inbox);
  return { ok: true, message: answer === 'accept' ? 'You now own this campaign.' : answer === 'decline' ? 'Declined. The owner is unchanged.' : 'Request cancelled.' };
}

/**
 * Super Admin reassigns a campaign without acceptance when its owner is away
 * or has left. This is a "to confirm" item in the prompt, so it is limited to
 * Super Admins and recorded as a forced transfer on the campaign's history.
 */
export async function reassignCampaign(campaignId: string, toEmail: string, reason: string): Promise<TransferResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!canForceReassign(session.role)) return { ok: false, message: 'Only a Super Admin can reassign a campaign.' };
  const id = idSchema.safeParse(campaignId);
  const to = emailSchema.safeParse(toEmail);
  if (!id.success || !to.success) return { ok: false, message: 'Pick who should take it over.' };
  if (reason.trim().length < 5) return { ok: false, message: 'Give a short reason.' };
  const target = await getStaffMember(to.data);
  if (!target || !can(target.role, 'campaigns.create')) return { ok: false, message: 'They cannot own campaigns.' };

  const admin = createAdminClient();
  const { data: campaign } = await admin.from('campaigns').select('owner_email').eq('id', id.data).maybeSingle();
  if (!campaign) return { ok: false, message: 'That campaign no longer exists.' };
  const from = campaign.owner_email?.toLowerCase() ?? session.email;
  if (from === to.data) return { ok: false, message: 'They already own it.' };

  // Any waiting hand-over is void once a Super Admin decides.
  await admin.from('campaign_transfers').update({ state: 'cancelled', answered_at: new Date().toISOString() }).eq('campaign_id', id.data).eq('state', 'pending');
  const { error: updateError } = await admin.from('campaigns').update({ owner_email: to.data, updated_at: new Date().toISOString() }).eq('id', id.data);
  if (updateError) return { ok: false, message: 'Could not reassign it.' };
  await admin.from('campaign_transfers').insert({ campaign_id: id.data, from_email: from, to_email: to.data, state: 'accepted', forced: true, note: reason.trim().slice(0, 500), answered_at: new Date().toISOString() });
  revalidatePath(`${ROUTES.admin.campaigns}/${id.data}`);
  return { ok: true, message: `${target.name} now owns it. This is recorded as a reassignment by ${session.name}.` };
}
