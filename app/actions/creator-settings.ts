'use server';

import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentCreator } from '@/lib/data/creator';

export interface SettingsActionResult {
  ok: boolean;
  message: string;
}

const passwordSchema = z.string().min(8, 'At least 8 characters.');

/**
 * Sets (or changes) a creator's password — used for the mandatory first-time
 * setup right after signup, a forgot-password reset, and a voluntary change
 * from Settings; all three are the same operation. Runs under the creator's
 * own session — `supabase.auth.updateUser` only ever touches the caller's
 * own identity, there's no path to anyone else's account here.
 *
 * Stamping `password_set_at` is what the rest of the app uses to know a
 * creator has ever set a password at all — every creator-facing page redirects
 * to /creator/create-password until this has run once (see migration 0017).
 */
export async function setCreatorPassword(newPassword: string): Promise<SettingsActionResult> {
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: 'Not permitted.' };

  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { ok: false, message: 'Could not set that password.' };

  const { error: stampError } = await supabase
    .from('creators')
    .update({ password_set_at: new Date().toISOString() })
    .eq('auth_user_id', user.id);
  if (stampError) return { ok: false, message: 'Password set, but something went wrong saving that — try again.' };

  return { ok: true, message: 'Password set.' };
}

/**
 * A creator turning off their own account — distinct from admin rejecting
 * an application, but deliberately reuses the same `rejected` status rather
 * than adding a second one nothing else needs to know about (RejectedStage's
 * copy stays neutral for exactly this reason). `creators.status` is locked
 * to admin/service-role by `guard_creator_review_fields` (migration 0004),
 * so this can't just run a plain update under the creator's own session —
 * it verifies the caller's own identity first, then writes via the service
 * role scoped to that one row, the same "verify normally, write privileged"
 * shape journey.ts and admin-creator.ts already use.
 */
export async function deactivateAccount(): Promise<SettingsActionResult> {
  const creator = await getCurrentCreator();
  if (!creator) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin.from('creators').update({ status: 'rejected' }).eq('id', creator.id);
  if (error) return { ok: false, message: 'Could not deactivate the account.' };

  // Signs the session out server-side; the caller does the actual
  // navigation client-side — an action ending in redirect() breaks when
  // called as a plain function rather than a <form action>, and this one
  // needs a confirm() dialog first, so it can't be a plain form action.
  const supabase = createClient();
  await supabase.auth.signOut();
  return { ok: true, message: 'Account deactivated.' };
}
