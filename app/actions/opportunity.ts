'use server';

import { revalidatePath } from 'next/cache';
import { todayIST } from '@/lib/dates';
import { toRupees } from '@/lib/schemas/money';
import { createClient } from '@/lib/supabase/server';
import { getApprovedCreator } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { logBriefEvent } from '@/lib/activity';
import { createAdminClient } from '@/lib/supabase/admin';
import { getBriefsOnLiveCampaigns, getBriefsWithDeal } from '@/lib/data/opportunities';
import { creatorAppliedUpdate } from '@/lib/teamUpdates';
import { adminBriefLink, notifyTeam } from '@/lib/notifyTeam';
import { ROUTES } from '@/lib/routes';
import type { ActionResult } from '@/app/actions/auth';
import type { Database } from '@/lib/database.types';

/**
 * Creator applying to a brief admin has marked open (migration 0025). RLS
 * ("creator applies to open briefs") re-checks both that the brief is
 * actually open and that this creator is approved, this app-level check is
 * just for a clean error message, not the real boundary.
 */
export async function applyToOpportunity(briefId: string, message?: string, suggestion?: { fee: number | string; reason: string }): Promise<ActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };

  // Only live work can be applied to: not a paused, finished or cancelled campaign.
  if (!(await getBriefsOnLiveCampaigns([briefId])).has(briefId)) return { ok: false, message: 'This brief is no longer open to apply.' };

  const { data: dates } = await createAdminClient().from('briefs').select('deadline').eq('id', briefId).maybeSingle();
  if (dates?.deadline && dates.deadline < todayIST()) return { ok: false, message: 'This brief’s deadline has passed.' };

  // BCN already made them an offer on this brief (or they agreed to it): answer that instead.
  if ((await getBriefsWithDeal(creator.id, [briefId])).has(briefId)) return { ok: false, message: 'BCN has already sent you an offer on this brief. Answer it under Offers.' };

  // A different fee, on a negotiable brief, always with a reason (migration 0058).
  let fee: number | null = null;
  let reason: string | null = null;
  if (suggestion) {
    const typed = toRupees(suggestion.fee);
    reason = suggestion.reason.trim();
    if (!Number.isInteger(typed) || typed < 1) return { ok: false, message: 'Your price must be a whole number, like 8,000.' };
    if (typed > 10_000_000) return { ok: false, message: 'Your price looks too large.' };
    fee = typed;
    if (reason.length < 10) return { ok: false, message: 'Say why in a sentence or two.' };
    const { data: pricing } = await createAdminClient().from('brief_pricing').select('negotiable').eq('brief_id', briefId).maybeSingle();
    if (pricing && (pricing as { negotiable?: boolean }).negotiable === false) return { ok: false, message: 'This brief has a fixed budget. Apply at the budget shown.' };
  }

  if ((message?.trim().length ?? 0) > 1000) return { ok: false, message: 'Keep your note under 1,000 characters.' };
  if (reason && reason.length > 1000) return { ok: false, message: 'Keep the reason under 1,000 characters.' };

  const supabase = createClient();
  const row = { brief_id: briefId, creator_id: creator.id, message: message?.trim() || null };
  const withFee: Database['public']['Tables']['brief_applications']['Insert'] = fee ? { ...row, suggested_fee: fee, fee_reason: reason, asked_count: 1 } : row;
  let { error } = await supabase.from('brief_applications').insert(withFee);
  // Before migration 0058 there are no fee columns: keep the suggestion in the message.
  if (error && fee && ['PGRST204', '42703'].includes(error.code ?? '')) {
    ({ error } = await supabase.from('brief_applications').insert({ ...row, message: [row.message, `Suggests ₹${fee.toLocaleString('en-IN')}: ${reason}`].filter(Boolean).join('\n\n') }));
  }

  if (error) {
    if (error.code === '23505') return { ok: false, message: 'You have already applied to this brief.' };
    if (error.code === '23514') return { ok: false, message: error.message };
    return { ok: false, message: 'We couldn’t send your application. Try again.' };
  }

  await logBriefEvent({ briefId, creatorId: creator.id, actor: creator.full_name, summary: `${creator.full_name} applied through Find work` });
  const { data: brief } = await createAdminClient().from('briefs').select('title, brand_id').eq('id', briefId).maybeSingle();
  await notifyTeam(
    creatorAppliedUpdate(creator.full_name, brief?.title ?? 'a campaign', message?.trim() || null, await adminBriefLink(brief?.brand_id, briefId))
  );

  revalidatePath(ROUTES.creator.opportunities);
  return { ok: true, message: 'Applied. If you are picked, the offer arrives under Offers and by email.' };
}
