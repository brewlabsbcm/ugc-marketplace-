'use server';

import { setFlash } from '@/lib/flash';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin/session';
import { recordAdminSignOut } from '@/lib/admin/sessionCutoff';
import { loginUrl } from '@/lib/routes';

/** Admin sign-in is the shared /login (app/actions/unified-auth.ts). */
export async function adminSignOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(ADMIN_SESSION_COOKIE)?.value;
  const session = token ? await verifyAdminSessionToken(token) : null;
  // Ends this person's admin sessions on every browser, not just this one.
  if (session) await recordAdminSignOut(session.email);
  jar.delete(ADMIN_SESSION_COOKIE);
  await setFlash('info', 'Logged out', 'See you soon.');
  redirect(loginUrl(undefined, 'signed_out'));
}
