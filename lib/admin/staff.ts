import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { ADMIN_EMAILS, isAllowedAdminEmail, verifyAdminPassword, verifyPasswordHash } from '@/lib/admin/credentials';

/**
 * Who can sign in to admin, and as what (migration 0047).
 *
 * - owner: everything. The two built-in admins (env vars) always are, plus
 *   anyone an owner adds as one (web dev team, CEOs).
 * - team: the internal team. Everything except creators' payment details,
 *   System health and the team list.
 */
export type AdminRole = 'owner' | 'team';

export interface StaffMember {
  email: string;
  name: string;
  role: AdminRole;
  /** One of the two env-var admins; can't be changed or removed in the app. */
  builtIn: boolean;
}

export const ROLE_LABEL: Record<AdminRole, string> = { owner: 'Owner', team: 'Internal team' };

function nameFromEmail(email: string): string {
  const local = email.split('@')[0];
  return local.charAt(0).toUpperCase() + local.slice(1);
}

async function staffRow(email: string) {
  const { data, error } = await createAdminClient()
    .from('staff_accounts')
    .select('email, name, role, password_hash, active')
    .eq('email', email)
    .maybeSingle();
  // Before migration 0047 there's no table: only the built-in admins exist.
  if (error) return null;
  return data;
}

/** The active staff member with this email, or null. */
export async function getStaffMember(email: string): Promise<StaffMember | null> {
  const normalized = email.trim().toLowerCase();
  if (isAllowedAdminEmail(normalized)) {
    return { email: normalized, name: nameFromEmail(normalized), role: 'owner', builtIn: true };
  }
  const row = await staffRow(normalized);
  if (!row || !row.active) return null;
  return { email: row.email, name: row.name, role: row.role, builtIn: false };
}

/** Whether this email signs in to admin (the shared /login sends it there). */
export async function isStaffEmail(email: string): Promise<boolean> {
  return (await getStaffMember(email)) !== null;
}

export async function verifyStaffPassword(email: string, password: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  if (isAllowedAdminEmail(normalized)) return verifyAdminPassword(normalized, password);
  const row = await staffRow(normalized);
  if (!row || !row.active || !row.password_hash) return false;
  return verifyPasswordHash(row.password_hash, password);
}

export async function recordStaffSignIn(email: string): Promise<void> {
  await createAdminClient().from('staff_accounts').update({ last_sign_in_at: new Date().toISOString() }).eq('email', email);
}

/** Every owner's email: the two built-in admins plus active staff added as
 *  an owner. Internal-team members aren't included. For what only owners
 *  should get (brand enquiries with budgets). */
export async function getOwnerEmails(): Promise<string[]> {
  const { data, error } = await createAdminClient().from('staff_accounts').select('email').eq('role', 'owner').eq('active', true);
  const added = error ? [] : (data ?? []).map((r) => r.email.toLowerCase());
  return [...new Set([...ADMIN_EMAILS, ...added])];
}

