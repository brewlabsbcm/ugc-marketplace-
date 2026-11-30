import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';

import { isMissingSchema } from '@/lib/data/schemaGuard';
import { paidWork, workTotal } from '@/lib/pieces';

/** True when `brief_pricing` isn't there yet (migration 0041 not applied). */
export const isMissingPricingTable = isMissingSchema;

/**
 * What one creator has agreed to be paid on each brief: the whole deal they
 * accepted, videos and statics, by brief id. This is the one source for
 * "your pay": the brief's own budget (below) is only what applicants are
 * shown, and is never what an agreed creator is paid. Service role,
 * always filtered to one creator the caller has already resolved.
 */
export async function getAgreedPayByBrief(
  supabase: SupabaseClient<Database>,
  creatorId: string,
  briefIds: string[]
): Promise<Map<string, number>> {
  if (briefIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from('brief_creator_tracking')
    .select('*')
    .eq('creator_id', creatorId)
    .eq('offer_state', 'accepted')
    .in('brief_id', briefIds);
  if (error) return new Map();
  return new Map((data ?? []).map((d) => [d.brief_id, workTotal(paidWork(d))] as const).filter(([, total]) => total > 0));
}

/**
 * The budget per creator on each brief, for all of their work on it, by brief
 * id (migration 0041). Always the whole job, never a fee per video. Callers
 * pass whichever client fits: admin's service role reads every row, a
 * creator's session reads only open briefs (RLS). Until the migration is
 * applied this returns an empty map instead of failing, so Find work and
 * admin keep working, just without a price.
 */
export async function getCreatorPayByBrief(
  supabase: SupabaseClient<Database>,
  briefIds: string[]
): Promise<Map<string, number>> {
  if (briefIds.length === 0) return new Map();
  const { data, error } = await supabase.from('brief_pricing').select('brief_id, creator_pay').in('brief_id', briefIds);
  if (isMissingPricingTable(error)) return new Map();
  if (error) throw error;
  return new Map(data.map((r) => [r.brief_id, r.creator_pay]));
}
