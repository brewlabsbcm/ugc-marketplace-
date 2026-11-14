import 'server-only';
import type { createAdminClient } from '@/lib/supabase/admin';
import { siteOrigin } from '@/lib/siteUrl';

/**
 * A one-time link that signs someone in and sends them to `next` (the
 * create-password or reset-password page).
 *
 * Built from the token's hash and pointing straight at our own
 * /auth/callback, rather than Supabase's `action_link`. That link went
 * through Supabase's verify page, which for a link made on the server
 * hands the session back in the URL fragment (#access_token=...); a
 * server route can't read a fragment, so every approval and reset email
 * landed on "That link didn't work" (test run, 14 Nov 2026). It also
 * depended on the address being on Supabase's redirect allowlist. This
 * link needs neither, and works in any browser or mail app.
 */
export async function passwordLink(
  admin: ReturnType<typeof createAdminClient>,
  email: string,
  next: string
): Promise<string | null> {
  const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) return null;

  const url = new URL('/auth/callback', await siteOrigin());
  url.searchParams.set('token_hash', tokenHash);
  url.searchParams.set('type', 'recovery');
  url.searchParams.set('next', next);
  return url.toString();
}
