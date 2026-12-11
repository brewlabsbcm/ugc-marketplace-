import { createClient } from '@/lib/supabase/server';
import type { PayoutDetails } from '@/lib/types';
import { readablePayout } from '@/lib/payoutCrypto';
import { lastFour } from '@/lib/domain/money';

/** What a creator's own screens get: the account and PAN only as their last four. */
export type MaskedPayout = Omit<PayoutDetails, 'account_number' | 'pan_number'> & {
  account_last4: string | null;
  pan_last4: string | null;
};

/** RLS-scoped to the caller's own row, see migration 0024. The account
 *  and PAN numbers are read here only to take their last four digits; the
 *  full values are never handed to a page. */
export async function getPayoutDetails(): Promise<MaskedPayout | null> {
  const supabase = createClient();
  const { data, error } = await supabase.from('creator_payout_details').select('*').maybeSingle();
  if (error) throw error;
  const readable = readablePayout(data);
  if (!readable) return null;
  const { account_number, pan_number, ...rest } = readable;
  return { ...rest, account_last4: lastFour(account_number), pan_last4: lastFour(pan_number) };
}
