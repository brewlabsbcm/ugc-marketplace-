import { createClient } from '@/lib/supabase/server';
import type { ShippingAddress } from '@/lib/types';

/** RLS-scoped to the caller's own row — see migration 0034. */
export async function getShippingAddress(): Promise<ShippingAddress | null> {
  const supabase = createClient();
  const { data, error } = await supabase.from('creator_shipping_addresses').select('*').maybeSingle();
  if (error) throw error;
  return data;
}
