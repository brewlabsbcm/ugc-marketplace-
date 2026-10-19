import { createClient } from '@/lib/supabase/server';
import type { PayoutDetails } from '@/lib/types';

/** RLS-scoped to the caller's own row — see migration 0024. */
export async function getPayoutDetails(): Promise<PayoutDetails | null> {
  const supabase = createClient();
  const { data, error } = await supabase.from('creator_payout_details').select('*').maybeSingle();
  if (error) throw error;
  return data;
}
