import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';

import { isMissingSchema } from '@/lib/data/schemaGuard';

/** True when `brief_pricing` isn't there yet (migration 0041 not applied). */
export const isMissingPricingTable = isMissingSchema;

/**
 * BCN's creator pay for each brief, by brief id (migration 0041). Callers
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
