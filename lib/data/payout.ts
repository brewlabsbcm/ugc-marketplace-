import { createClient } from '@/lib/supabase/server';
import type { PayoutDetails } from '@/lib/types';
import { readablePayout } from '@/lib/payoutCrypto';

/** RLS-scoped to the caller's own row — see migration 0024. The account
 *  and PAN numbers are decrypted here (lib/payoutCrypto.ts). */
export async function getPayoutDetails(): Promise<PayoutDetails | null> {
  const supabase = createClient();
  const { data, error } = await supabase.from('creator_payout_details').select('*').maybeSingle();
  if (error) throw error;
  return readablePayout(data);
}
