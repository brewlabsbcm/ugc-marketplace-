import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';

/**
 * Signing out of admin ends that person's sessions everywhere (audit L-2).
 * The session cookie is signed, not stored, so deleting it on one browser
 * left any copy of it working for up to 12 hours. Now signing out records
 * the time (migration 0052), and a session issued before it is refused.
 */
export async function recordAdminSignOut(email: string): Promise<void> {
  const { error } = await createAdminClient()
    .from('admin_session_cutoffs')
    .upsert({ email: email.trim().toLowerCase(), signed_out_at: new Date().toISOString() });
  if (error && !isMissingSchema(error)) console.error('[admin sign-out] could not record:', error.message);
}

/** Whether this session was issued before its owner last signed out. */
export async function signedOutSince(email: string, issuedAt: number): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from('admin_session_cutoffs')
    .select('signed_out_at')
    .eq('email', email.trim().toLowerCase())
    .maybeSingle();
  // Before migration 0052 there's nothing to check against. Any other
  // error counts as signed out: a session is never let through unchecked.
  if (error) return !isMissingSchema(error);
  if (!data) return false;
  return issuedAt < Math.floor(new Date(data.signed_out_at).getTime() / 1000);
}
