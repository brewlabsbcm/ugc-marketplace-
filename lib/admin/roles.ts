/**
 * The admin roles, re-exported from lib/permissions.ts (the single table).
 * Kept so older imports keep working. Safe to import anywhere.
 */
import { STAFF_ROLES, STAFF_ROLE_LABEL, PERMISSION_ROWS, CAPABILITY_ROLES, type StaffRole } from '@/lib/permissions';

export type AdminRole = StaffRole;
export const ROLES: readonly AdminRole[] = STAFF_ROLES;
export const ROLE_LABEL: Record<AdminRole, string> = STAFF_ROLE_LABEL;

/** For the Team page: each permission and the roles that have it. */
export const PERMISSIONS: { label: string; roles: readonly AdminRole[] }[] = PERMISSION_ROWS.map((row) => ({
  label: row.label,
  roles: CAPABILITY_ROLES[row.capability],
}));
