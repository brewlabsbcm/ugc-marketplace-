'use server';

import { z } from 'zod';
import { setLoginBlocked } from '@/lib/loginBlock';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export interface BrandSettingsResult {
  ok: boolean;
  message: string;
}

const passwordSchema = z.string().min(8, 'At least 8 characters.');

/**
 * Lets a brand change the password admin originally set for it. Runs under
 * the brand's own session — `supabase.auth.updateUser` only ever touches the
 * caller's own identity, there's no path to anyone else's account here.
 */
export async function setBrandPassword(newPassword: string): Promise<BrandSettingsResult> {
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: 'Not permitted.' };

  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { ok: false, message: 'Could not set that password.' };

  return { ok: true, message: 'Password changed.' };
}

/**
 * A brand turning off its own account. `brands` has no self-service write
 * policy at all (only `brand reads own record` — select-only — and the
 * admin/service-role policy), so this can't just run a plain update under
 * the brand's own session — it verifies the caller's own brand row first,
 * then writes via the service role scoped to that one row. Same
 * "verify normally, write privileged" shape creator-settings.ts's
 * deactivateAccount() already uses. `brandSignIn` (app/actions/brand-auth.ts)
 * already refuses a non-'active' status, so this is what actually locks
 * the account out.
 */
export async function deactivateBrandAccount(): Promise<BrandSettingsResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: 'Not permitted.' };

  const { data: brand } = await supabase.from('brands').select('id').eq('auth_user_id', user.id).maybeSingle();
  if (!brand) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin.from('brands').update({ status: 'inactive' }).eq('id', brand.id);
  if (error) return { ok: false, message: 'Could not deactivate the account.' };
  await setLoginBlocked(admin, user.id, true);

  await supabase.auth.signOut();
  return { ok: true, message: 'Account deactivated.' };
}
