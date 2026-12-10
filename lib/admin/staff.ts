import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import type { AdminRole } from '@/lib/admin/roles';
import { verifyPasswordHash } from '@/lib/admin/credentials';

/**
 * Who can sign in to admin, and as what. Staff exist only in the database
 * (staff_accounts, migration 0064): no env-var accounts. What each role can
 * do is in lib/permissions.ts.
 */
export { ROLE_LABEL, type AdminRole } from '@/lib/admin/roles';

export interface StaffMember {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  /** Sessions issued before this moment are refused (password reset, role change). */
  sessionValidAfter: string | null;
}

async function staffRow(email: string) {
  const { data, error } = await createAdminClient()
    .from('staff_accounts')
    .select('id, email, name, role, password_hash, active, session_valid_after')
    .eq('email', email)
    .maybeSingle();
  // A read error is treated as "no such person": access is never granted on an error.
  if (error) return null;
  return data;
}

/** The active staff member with this email, or null. */
export async function getStaffMember(email: string): Promise<StaffMember | null> {
  const row = await staffRow(email.trim().toLowerCase());
  if (!row || !row.active) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role, sessionValidAfter: row.session_valid_after ?? null };
}

/** Whether this email signs in to admin (the shared /login sends it there). */
export async function isStaffEmail(email: string): Promise<boolean> {
  return (await getStaffMember(email)) !== null;
}

export async function verifyStaffPassword(email: string, password: string): Promise<boolean> {
  const row = await staffRow(email.trim().toLowerCase());
  if (!row || !row.active || !row.password_hash) return false;
  return verifyPasswordHash(row.password_hash, password);
}

export async function recordStaffSignIn(email: string): Promise<void> {
  await createAdminClient().from('staff_accounts').update({ last_sign_in_at: new Date().toISOString() }).eq('email', email);
}

/** Every active Super Admin's email: who gets enquiries and platform alerts. */
export async function getSuperAdminEmails(): Promise<string[]> {
  const { data, error } = await createAdminClient().from('staff_accounts').select('email').eq('role', 'super_admin').eq('active', true);
  if (error) return [];
  return [...new Set((data ?? []).map((r) => r.email.toLowerCase()))];
}

/** Active staff who may see enquiries: Super Admins and Executors. */
export async function getEnquiryRecipientEmails(): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from('staff_accounts')
    .select('email')
    .in('role', ['super_admin', 'executor'])
    .eq('active', true);
  if (error) return [];
  return [...new Set((data ?? []).map((r) => r.email.toLowerCase()))];
}
