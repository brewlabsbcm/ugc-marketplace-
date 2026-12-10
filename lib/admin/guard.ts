import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin/session';
import { getStaffMember, type StaffMember } from '@/lib/admin/staff';
import { signedOutSince } from '@/lib/admin/sessionCutoff';
import { ROUTES, loginUrl } from '@/lib/routes';
import { can, type Capability } from '@/lib/permissions';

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
  if (cutOff || !member) return null;
  // A password reset or role change ends sessions issued before it.
  if (member.sessionValidAfter && session.issuedAt < Math.floor(new Date(member.sessionValidAfter).getTime() / 1000)) return null;
  return member;
});

/** Super Admin only: platform health, staff and roles. */
export async function getSuperAdminSession(): Promise<StaffMember | null> {
  const session = await getAdminSession();
  return session && can(session.role, 'staff.manage') ? session : null;
}

/** Super Admin or Finance + HR: bank details, PAN, recording and returning payments. */
export async function getFinanceSession(): Promise<StaffMember | null> {
  const session = await getAdminSession();
  return session && can(session.role, 'payments.record') ? session : null;
}

/** Super Admin or Executor: creating and running campaigns. */
export async function getCampaignRunnerSession(): Promise<StaffMember | null> {
  const session = await getAdminSession();
  return session && can(session.role, 'campaigns.run') ? session : null;
}

/** For admin pages: the signed-in staff member, or /login. */
export async function requireAdmin(): Promise<StaffMember> {
  const session = await getAdminSession();
  if (!session) redirect(loginUrl(undefined, 'session_expired'));
  return session;
}

/** For admin pages only some roles may open: the staff member, or back to To-do. */
export async function requireCapability(capability: Capability): Promise<StaffMember> {
  const session = await requireAdmin();
  if (!can(session.role, capability)) redirect(ROUTES.admin.inbox);
  return session;
}
