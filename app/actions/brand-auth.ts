'use server';

import { z } from 'zod';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ROUTES } from '@/lib/routes';
import { getAuthUserId } from '@/lib/auth/current';

export interface BrandAuthResult {
  ok: boolean;
  message: string;
}

const passwordSchema = z.string().min(8, 'At least 8 characters.');

/**
 * Sets (or changes) a brand's password, the mandatory first-time setup
 * right after self-serve signup, reached via the emailed recovery link
 * (same mechanism as a creator's app/actions/creator-settings.ts:
 * setCreatorPassword). Runs under the brand's own session:
 * `supabase.auth.updateUser` only ever touches the caller's own identity.
 */
export async function setBrandPassword(newPassword: string): Promise<BrandAuthResult> {
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();
  const userId = await getAuthUserId();
  if (!userId) return { ok: false, message: 'Your session has ended. Open the link in your email again.' };

  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { ok: false, message: passwordErrorMessage(error.message) };

  // A new password ends every other open session of this account.
  await supabase.auth.signOut({ scope: 'others' });

  // The "password set" flag is stamped with the server's own access, after the
  // session check above. With the brand's own session the write was refused by
  // the column grants, so the flag never saved (audit H6 / DU-01).
  const { error: stampError } = await createAdminClient()
    .from('brands')
    .update({ password_set_at: new Date().toISOString() })
    .eq('auth_user_id', userId);
  if (stampError) return { ok: false, message: 'Your password is set, but we couldn’t finish setting up. Press the button again.' };

  redirect(ROUTES.brand.home);
}

/** Supabase's reasons, in words a person can act on. */
function passwordErrorMessage(reason: string): string {
  const r = reason.toLowerCase();
  if (r.includes('same') || r.includes('different')) return 'Choose a password you haven’t used here before.';
  if (r.includes('weak') || r.includes('short')) return 'That password is too easy to guess. Use at least 8 characters with a mix of letters and numbers.';
  return 'We couldn’t set that password. Try again.';
}
