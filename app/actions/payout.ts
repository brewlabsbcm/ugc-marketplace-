'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getApprovedCreator } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { payoutDetailsSchema, type PayoutDetailsInput } from '@/lib/schemas/payout';
import { ROUTES } from '@/lib/routes';
import { encryptPayoutValue } from '@/lib/payoutCrypto';
import type { ActionResult } from '@/app/actions/auth';

/**
 * Upsert rather than a plain insert — a creator editing their already-saved
 * bank details hits the same `creator_id` unique constraint (migration
 * 0024), so this needs `onConflict` to update in place instead of erroring.
 */
export async function upsertPayoutDetails(input: PayoutDetailsInput): Promise<ActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const parsed = payoutDetailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();
  const { error } = await supabase.from('creator_payout_details').upsert(
    {
      creator_id: creator.id,
      account_holder_name: parsed.data.accountHolderName,
      bank_name: parsed.data.bankName,
      account_number: encryptPayoutValue(parsed.data.accountNumber),
      ifsc: parsed.data.ifsc,
      pan_number: encryptPayoutValue(parsed.data.panNumber),
    },
    { onConflict: 'creator_id' }
  );

  if (error) return { ok: false, message: 'We couldn’t save your bank details. Check them and try again.' };

  revalidatePath(ROUTES.creator.profile);
  return { ok: true, message: 'Bank details saved.' };
}
