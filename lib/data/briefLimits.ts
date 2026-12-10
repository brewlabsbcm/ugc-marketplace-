import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isMissingSchema } from '@/lib/data/schemaGuard';

/**
 * "Maximum we can pay" per creator on a brief (brief_limits, migration 0066).
 * Server only, service role only: no creator or brand session can read the
 * table, and this value is never returned to a page a creator or brand sees.
 * Null when none is set or migration 0066 is not applied yet.
 */
export async function getMaximum(admin: SupabaseClient, briefId: string): Promise<number | null> {
  const { data, error } = await admin.from('brief_limits').select('max_per_creator').eq('brief_id', briefId).maybeSingle();
  if (error) {
    if (isMissingSchema(error)) return null;
    throw error;
  }
  return (data as { max_per_creator: number } | null)?.max_per_creator ?? null;
}
