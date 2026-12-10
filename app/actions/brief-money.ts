'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { canRunCampaign } from '@/lib/permissions';
import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { failed } from '@/lib/health/events';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { logBriefEvent } from '@/lib/activity';
import { breakdown } from '@/lib/domain/money';
import { releaseWaitingScripts } from '@/lib/data/scripts';
import { briefMoneySchema, planDateProblem, type BriefMoneyInput } from '@/lib/schemas/briefMoney';
import { ROUTES } from '@/lib/routes';
import { z } from 'zod';
import type { ActionResult } from '@/app/actions/auth';

const NEEDS_0066 = 'Migration 0066 is not applied yet, so money lines cannot be saved. Apply it, then try again.';

/**
 * Sets a brief's three money lines, the most BCN can pay one creator (kept
 * on the server, never shown to creators or brands) and the plan: final
 * delivery date and the two approval switches. Only the campaign's owner or
 * a Super Admin may change it, and not once the campaign has ended.
 */
export async function saveBriefMoney(briefId: string, input: BriefMoneyInput): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!z.string().uuid().safeParse(briefId).success) return { ok: false, message: 'That brief was not found.' };
  const parsed = briefMoneySchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const v = parsed.data;

  const admin = createAdminClient();
  const { data: brief } = await admin.from('briefs').select('id, campaign_id, statics_needed').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'That brief was not found.' };
  const { data: campaign } = await admin.from('campaigns').select('owner_email, status, due_on').eq('id', brief.campaign_id).maybeSingle();
  if (!campaign) return { ok: false, message: 'That brief is not on a campaign.' };
  if (!canRunCampaign(session.role, session.email, { ownerId: campaign.owner_email ?? null })) {
    return { ok: false, message: 'Only the campaign’s owner or a Super Admin can change this.' };
  }
  if (campaign.status === 'completed' || campaign.status === 'cancelled') return { ok: false, message: 'This campaign has ended, so it cannot be changed.' };

  const { data: planBefore, error: readError } = await admin.from('brief_plan').select('final_delivery_on, approve_scripts').eq('brief_id', briefId).maybeSingle();
  if (readError) return { ok: false, message: isMissingSchema(readError) ? NEEDS_0066 : 'Could not read the brief.' };
  const dateProblem = planDateProblem(v.finalDeliveryOn, planBefore?.final_delivery_on ?? null);
  if (dateProblem) return { ok: false, message: dateProblem };
  if (campaign.due_on && v.finalDeliveryOn > campaign.due_on) return { ok: false, message: `The campaign is due on ${campaign.due_on}. Pick that date or earlier, or move the campaign date first.` };

  const months = v.adRightsMonths === '' ? null : (Number(v.adRightsMonths) as 1 | 3 | 6 | 12);
  const now = new Date().toISOString();
  const money = await admin.from('brief_money').upsert(
    { brief_id: briefId, videos: v.videos, content_fee_per_video: v.contentFeePerVideo, ad_rights_months: months, ad_rights_fee: months === null ? 0 : v.adRightsFee, posting_fee: v.postingFee, updated_at: now },
    { onConflict: 'brief_id' }
  );
  if (money.error) return isMissingSchema(money.error) ? { ok: false, message: NEEDS_0066 } : failed('campaign', 'Could not save the money lines.', money.error);

  if (v.maxPerCreator === '') await admin.from('brief_limits').delete().eq('brief_id', briefId);
  else {
    const limit = await admin.from('brief_limits').upsert({ brief_id: briefId, max_per_creator: Number(v.maxPerCreator), updated_at: now }, { onConflict: 'brief_id' });
    if (limit.error) return failed('campaign', 'The money lines were saved but the maximum was not. Save again.', limit.error);
  }
  const plan = await admin.from('brief_plan').upsert(
    { brief_id: briefId, final_delivery_on: v.finalDeliveryOn, approve_creators: v.approveCreators, approve_scripts: v.approveScripts, updated_at: now },
    { onConflict: 'brief_id' }
  );
  if (plan.error) return failed('campaign', 'The money lines were saved but the plan was not. Save again.', plan.error);

  // The videos on the money lines are the videos each creator is asked for, and
  // Open to apply shows the new total. A brief with statics keeps its own counts
  // and budget: the money lines don't price a static.
  if (!brief.statics_needed) {
    await admin.from('briefs').update({ videos_needed: v.videos }).eq('id', briefId);
    const total = breakdown({ videos: v.videos, contentFeePerVideo: v.contentFeePerVideo, adRightsMonths: months, adRightsFee: months === null ? 0 : v.adRightsFee, postingFee: v.postingFee }).total;
    await admin.from('brief_pricing').update({ creator_pay: total, updated_at: now }).eq('brief_id', briefId);
  }
  // The brief's deadline and its final delivery date are one date.
  const dated = await admin.from('briefs').update({ deadline: v.finalDeliveryOn }).eq('id', briefId);
  if (dated.error) return { ok: false, message: dated.error.code === '23514' ? dated.error.message : 'The money lines were saved but the deadline was not. Save again.' };
  const released = !v.approveScripts && planBefore?.approve_scripts ? await releaseWaitingScripts(briefId) : 0;

  await logBriefEvent({ briefId, actor: session.email, summary: 'Updated the money lines and plan' });
  revalidatePath(`${ROUTES.admin.campaigns}/${brief.campaign_id}`);
  return { ok: true, message: released ? `Saved. ${released} waiting script${released === 1 ? '' : 's'} went to the creator.` : 'Saved.' };
}
