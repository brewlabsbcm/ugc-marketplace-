'use server';

import { getActiveBrand } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

export interface BrandSettingsResult {
  ok: boolean;
  message: string;
}

const passwordSchema = z.string().min(8, 'At least 8 characters.');

/**
 * Lets a brand change the password admin originally set for it. Runs under
 * the brand's own session, `supabase.auth.updateUser` only ever touches the
 * caller's own identity, there's no path to anyone else's account here.
 */
export async function setBrandPassword(newPassword: string): Promise<BrandSettingsResult> {
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();
  if (!(await getActiveBrand())) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) {
    const reason = error.message.toLowerCase();
    if (reason.includes('same') || reason.includes('different')) return { ok: false, message: 'Choose a password you haven’t used here before.' };
    return { ok: false, message: 'We couldn’t change your password. Try again.' };
  }

  // A new password ends every other open session of this account.
  await supabase.auth.signOut({ scope: 'others' });
  return { ok: true, message: 'Password changed.' };
}
