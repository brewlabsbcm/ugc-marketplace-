import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin/session';
import { getStaffMember, type StaffMember } from '@/lib/admin/staff';
import { signedOutSince } from '@/lib/admin/sessionCutoff';
import { loginUrl } from '@/lib/routes';

/** Server Components and Server Actions only: reads the session cookie via
 *  `next/headers`, which middleware (edge runtime) can't use. Also checks
 *  the person still has access and with which role, so deactivating a
 *  team member takes effect on their next request. Read once per request
 *  (React cache), however many components ask. */
export const getAdminSession = cache(async (): Promise<StaffMember | null> => {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await verifyAdminSessionToken(token);
  if (!session) return null;
  const [cutOff, member] = await Promise.all([signedOutSince(session.email, session.issuedAt), getStaffMember(session.email)]);
  if (cutOff) return null;
  return member;
});

/** Owners only: payment details, System health and the team list. */
export async function getOwnerSession(): Promise<StaffMember | null> {
  const session = await getAdminSession();
  return session?.role === 'owner' ? session : null;
}

/** For admin pages: the signed-in staff member, or /login. */
export async function requireAdmin(): Promise<StaffMember> {
  const session = await getAdminSession();
  if (!session) redirect(loginUrl(undefined, 'session_expired'));
  return session;
}
