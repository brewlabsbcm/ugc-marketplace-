import 'server-only';
import { cookies } from 'next/headers';
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin/session';
import { getStaffMember, type StaffMember } from '@/lib/admin/staff';
import { signedOutSince } from '@/lib/admin/sessionCutoff';

/** Server Components and Server Actions only — reads the session cookie via
 *  `next/headers`, which middleware (edge runtime) can't use. Also checks
 *  the person still has access and with which role, so deactivating a
 *  team member takes effect on their next request. */
export async function getAdminSession(): Promise<StaffMember | null> {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await verifyAdminSessionToken(token);
  if (!session) return null;
  if (await signedOutSince(session.email, session.issuedAt)) return null;
  return getStaffMember(session.email);
}

/** Owners only: payment details, System health and the team list. */
export async function getOwnerSession(): Promise<StaffMember | null> {
  const session = await getAdminSession();
  return session?.role === 'owner' ? session : null;
}
