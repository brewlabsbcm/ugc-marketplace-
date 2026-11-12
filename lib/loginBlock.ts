import 'server-only';
import type { createAdminClient } from '@/lib/supabase/admin';

/**
 * Blocks or unblocks a portal login (audit M-3). Turning a brand inactive
 * only stopped the sign-in form; a session already open kept working
 * against the database. A blocked (banned) Supabase login can't refresh its
 * session, so access ends within the hour the current token has left, and
 * signing in again is refused. Unblocking gives the same login back.
 */
export async function setLoginBlocked(
  admin: ReturnType<typeof createAdminClient>,
  authUserId: string | null,
  blocked: boolean
): Promise<void> {
  if (!authUserId) return;
  // About 100 years: Supabase has no "forever", and 'none' lifts it.
  const { error } = await admin.auth.admin.updateUserById(authUserId, { ban_duration: blocked ? '876000h' : 'none' });
  if (error) console.error('[login block] could not update:', error.message);
}
