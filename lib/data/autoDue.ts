import 'server-only';
import type { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { todayIST } from '@/lib/dates';
import { addDays, DEFAULT_TURNAROUND_DAYS, profileTurnaroundDays } from '@/lib/tracker';

type Admin = ReturnType<typeof createAdminClient>;

/** A creator's turnaround on a brief: BCN's number on the tracker, else
 *  their profile answer, else a week. */
export async function turnaroundDays(admin: Admin, briefId: string, creatorId: string): Promise<number> {
  const [{ data: tracking, error }, { data: creator }] = await Promise.all([
    admin
      .from('brief_creator_tracking')
      .select('turnaround_days')
      .eq('brief_id', briefId)
      .eq('creator_id', creatorId)
      .maybeSingle(),
    admin.from('creators').select('turnaround').eq('id', creatorId).maybeSingle(),
  ]);
  if (error && !isMissingSchema(error)) console.error('[due date] could not read turnaround:', error.message);
  return tracking?.turnaround_days ?? profileTurnaroundDays(creator?.turnaround) ?? DEFAULT_TURNAROUND_DAYS;
}

/**
 * Sets the video due date to today plus the creator's turnaround: the
 * sheet's "TAT: 5-7 days from receiving products", done for BCN. Called
 * when the product is marked delivered (and, for a brief with no product,
 * when the script is first shared and no date is set). `onlyIfEmpty`
 * leaves a date BCN already chose alone. Returns the date set, or null.
 */
export async function setAutoDueDate(
  admin: Admin,
  briefId: string,
  creatorId: string,
  { onlyIfEmpty }: { onlyIfEmpty: boolean }
): Promise<{ date: string; days: number } | null> {
  if (onlyIfEmpty) {
    const { data } = await admin
      .from('brief_creators')
      .select('video_due_date')
      .eq('brief_id', briefId)
      .eq('creator_id', creatorId)
      .maybeSingle();
    if (!data || data.video_due_date) return null;
  }
  const days = await turnaroundDays(admin, briefId, creatorId);
  // Never later than the campaign itself, while that date is still ahead.
  const { data: brief } = await admin.from('briefs').select('campaign_id').eq('id', briefId).maybeSingle();
  const { data: campaign } = brief?.campaign_id ? await admin.from('campaigns').select('due_on').eq('id', brief.campaign_id).maybeSingle() : { data: null };
  const own = addDays(new Date(), days);
  const date = campaign?.due_on && campaign.due_on >= todayIST() && campaign.due_on < own ? campaign.due_on : own;
  const { error } = await admin
    .from('brief_creators')
    .update({ video_due_date: date })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);
  if (error) {
    if (!isMissingSchema(error)) console.error('[due date] could not set:', error.message);
    return null;
  }
  return { date, days };
}
