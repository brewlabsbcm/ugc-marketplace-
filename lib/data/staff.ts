import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { ADMIN_EMAILS } from '@/lib/admin/credentials';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import type { AdminRole } from '@/lib/admin/staff';

export interface StaffListEntry {
  id: string | null;
  name: string;
  email: string;
  role: AdminRole;
  builtIn: boolean;
  status: 'active' | 'invited' | 'deactivated';
  lastSignInAt: string | null;
}

/** Everyone with admin access, built-in owners first. `ready` is false
 *  until migration 0047 is applied. */
export async function getStaffList(): Promise<{ ready: boolean; staff: StaffListEntry[] }> {
  const builtIn: StaffListEntry[] = ADMIN_EMAILS.map((email) => ({
    id: null,
    name: email.split('@')[0].replace(/^./, (c) => c.toUpperCase()),
    email,
    role: 'owner',
    builtIn: true,
    status: 'active',
    lastSignInAt: null,
  }));
  const { data, error } = await createAdminClient()
    .from('staff_accounts')
    .select('id, name, email, role, active, password_set_at, last_sign_in_at')
    .order('created_at', { ascending: true });
  if (error) {
    if (isMissingSchema(error)) return { ready: false, staff: builtIn };
    throw error;
  }
  return {
    ready: true,
    staff: [
      ...builtIn,
      ...data.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        role: r.role,
        builtIn: false,
        status: !r.active ? ('deactivated' as const) : r.password_set_at ? ('active' as const) : ('invited' as const),
        lastSignInAt: r.last_sign_in_at,
      })),
    ],
  };
}
