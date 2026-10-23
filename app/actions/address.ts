'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentCreator } from '@/lib/data/creator';
import { shippingAddressSchema, type ShippingAddressInput } from '@/lib/schemas/address';
import { ROUTES } from '@/lib/routes';
import type { ActionResult } from '@/app/actions/auth';

/**
 * Upsert rather than a plain insert — a creator editing their already-saved
 * address hits the same `creator_id` unique constraint (migration 0034), so
 * this needs `onConflict` to update in place instead of erroring.
 */
export async function upsertShippingAddress(input: ShippingAddressInput): Promise<ActionResult> {
  const creator = await getCurrentCreator();
  if (!creator) return { ok: false, message: 'Your session has expired — please log in again.' };

  const parsed = shippingAddressSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();
  const { error } = await supabase.from('creator_shipping_addresses').upsert(
    {
      creator_id: creator.id,
      recipient_name: parsed.data.recipientName,
      phone: parsed.data.phone,
      address_line1: parsed.data.addressLine1,
      address_line2: parsed.data.addressLine2 || null,
      city: parsed.data.city,
      state: parsed.data.state,
      pincode: parsed.data.pincode,
    },
    { onConflict: 'creator_id' }
  );

  if (error) return { ok: false, message: 'Could not save your address — please check it and try again.' };

  revalidatePath(ROUTES.creator.profile);
  return { ok: true, message: 'Address saved.' };
}
