'use server';

import { z } from 'zod';
import { cookies } from 'next/headers';
import { ROLE_HINT_COOKIE } from '@/lib/admin/session';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getApprovedCreator } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { setLoginBlocked } from '@/lib/loginBlock';
import { isMissingSchema } from '@/lib/data/schemaGuard';

export interface SettingsActionResult {
  ok: boolean;
  message: string;
}

const passwordSchema = z.string().min(8, 'At least 8 characters.');

/**
 * Sets (or changes) a creator's password, used for the mandatory first-time
 * setup right after signup, a forgot-password reset, and a voluntary change
 * from Settings; all three are the same operation. Runs under the creator's
 * own session, `supabase.auth.updateUser` only ever touches the caller's
 * own identity, there's no path to anyone else's account here.
 *
 * Stamping `password_set_at` is what the rest of the app uses to know a
 * creator has ever set a password at all, every creator-facing page redirects
 * to /creator/create-password until this has run once (see migration 0017).
 */
export async function setCreatorPassword(newPassword: string): Promise<SettingsActionResult> {
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const supabase = createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) {
    const reason = error.message.toLowerCase();
    if (reason.includes('same') || reason.includes('different')) return { ok: false, message: 'Choose a password you haven’t used here before.' };
    return { ok: false, message: 'We couldn’t set that password. Try again.' };
  }

  // A new password ends every other open session of this account.
  await supabase.auth.signOut({ scope: 'others' });

  const { error: stampError } = await supabase
    .from('creators')
    .update({ password_set_at: new Date().toISOString() })
    .eq('id', creator.id);
  if (stampError) return { ok: false, message: 'Your password is set, but we couldn’t finish setting up. Press the button again.' };

  return { ok: true, message: 'Password saved.' };
}

/**
 * A creator closing their own account. Uses the same `rejected` status as
 * a turned-down application (no portal access, no writes) and stamps
 * left_at (migration 0053) so admin can tell the two apart. Their login is
 * blocked; BCN approving them again gives it back. `creators.status` is
 * locked to the service role (migration 0004), so the write goes through
 * it, scoped to the caller's own row.
 */
export async function deactivateAccount(): Promise<SettingsActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const admin = createAdminClient();
  let { error } = await admin.from('creators').update({ status: 'rejected', left_at: new Date().toISOString() }).eq('id', creator.id);
  if (error && isMissingSchema(error)) {
    ({ error } = await admin.from('creators').update({ status: 'rejected' }).eq('id', creator.id));
  }
  if (error) return { ok: false, message: 'We couldn’t close your account. Nothing changed; try again.' };
  await setLoginBlocked(admin, creator.auth_user_id, true);

  // Signs the session out server-side; the caller does the actual
  // navigation client-side, an action ending in redirect() breaks when
  // called as a plain function rather than a <form action>, and this one
  // needs a confirm() dialog first, so it can't be a plain form action.
  const supabase = createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(ROLE_HINT_COOKIE);
  return { ok: true, message: 'Your account is closed.' };
}
