import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import type { AdminRole } from '@/lib/admin/staff';

export interface StaffListEntry {
  id: string | null;
  name: string;
  email: string;
  role: AdminRole;
  /** Always false now: nobody is built in. Kept for the list component. */
  builtIn: boolean;
  status: 'active' | 'invited' | 'deactivated';
  lastSignInAt: string | null;
}

/** Everyone with admin access. `ready` is false until migration 0064 is applied. */
export async function getStaffList(): Promise<{ ready: boolean; staff: StaffListEntry[] }> {
  const { data, error } = await createAdminClient()
    .from('staff_accounts')
    .select('id, name, email, role, active, password_set_at, last_sign_in_at')
    .order('created_at', { ascending: true });
  if (error) {
    if (isMissingSchema(error)) return { ready: false, staff: [] };
    throw error;
  }
  return {
    ready: true,
    staff: [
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
