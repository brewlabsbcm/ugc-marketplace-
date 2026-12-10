'use server';

import { failed } from '@/lib/health/events';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getApprovedCreator } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { invoiceDetailsSchema, payoutDetailsSchema, type InvoiceDetailsInput, type PayoutDetailsInput } from '@/lib/schemas/payout';
import { ROUTES } from '@/lib/routes';
import { encryptPayoutValue, PayoutKeyError, PAYOUT_NOT_READY_MESSAGE } from '@/lib/payoutCrypto';
import { recordSystemEvent } from '@/lib/health/events';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import type { ActionResult } from '@/app/actions/auth';

/**
 * Upsert rather than a plain insert, a creator editing their already-saved
 * bank details hits the same `creator_id` unique constraint (migration
 * 0024), so this needs `onConflict` to update in place instead of erroring.
 */
export async function upsertPayoutDetails(input: PayoutDetailsInput): Promise<ActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const parsed = payoutDetailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();
  // A changed bank account is flagged to BCN before the next payment (migration 0057).
  const { data: before } = await supabase.from('creator_payout_details').select('id').eq('creator_id', creator.id).maybeSingle();
  let row;
  try {
    row = {
      creator_id: creator.id,
      account_holder_name: parsed.data.accountHolderName,
      bank_name: parsed.data.bankName,
      account_number: encryptPayoutValue(parsed.data.accountNumber),
      ifsc: parsed.data.ifsc,
      pan_number: encryptPayoutValue(parsed.data.panNumber),
    };
  } catch (e) {
    if (e instanceof PayoutKeyError) {
      await recordSystemEvent('error', 'payout', 'Bank details could not be saved: the encryption key is missing or invalid.');
      return { ok: false, message: PAYOUT_NOT_READY_MESSAGE };
    }
    throw e;
  }
  let { error } = await supabase
    .from('creator_payout_details')
    .upsert({ ...row, ...(before ? { bank_changed_at: new Date().toISOString() } : {}) }, { onConflict: 'creator_id' });
  // Before migration 0057 there's no bank_changed_at column: save without it.
  if (error && isMissingSchema(error)) ({ error } = await supabase.from('creator_payout_details').upsert(row, { onConflict: 'creator_id' }));

  if (error) return failed('payout', 'We couldn’t save your bank details. Check them and try again.', error);

  revalidatePath(ROUTES.creator.profile);
  return { ok: true, message: 'Bank details saved.' };
}

/** Legal name, GST and billing address: printed on every invoice. Saved on
 *  the same row as the bank account, so the bank account comes first. */
export async function saveInvoiceDetails(input: InvoiceDetailsInput): Promise<ActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };
  const parsed = invoiceDetailsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const v = parsed.data;

  const supabase = createClient();
  const { data, error } = await supabase
    .from('creator_payout_details')
    .update({
      legal_name: v.legalName,
      gst_registered: v.gstRegistered,
      gstin: v.gstRegistered ? (v.gstin ?? null) : null,
      billing_address_line1: v.line1,
      billing_address_line2: v.line2 || null,
      billing_city: v.city,
      billing_state: v.state,
      billing_pincode: v.pincode,
    })
    .eq('creator_id', creator.id)
    .select('id');
  if (error) return failed('payout', 'We couldn’t save these details. Check them and try again.', error);
  if (!data?.length) return { ok: false, message: 'Save your bank account first, then these.' };

  revalidatePath(ROUTES.creator.profile);
  revalidatePath(ROUTES.creator.invoices);
  return { ok: true, message: 'Saved. These go on your invoices.' };
}
