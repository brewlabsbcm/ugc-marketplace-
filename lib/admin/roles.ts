/**
 * The admin roles and what each can do, in one place: the Team page shows
 * this table, and the checks in the code (getOwnerSession, `role === 'owner'`)
 * must match it. Safe to import anywhere.
 */
export type AdminRole = 'owner' | 'team';

export const ROLES: readonly AdminRole[] = ['owner', 'team'];

export const ROLE_LABEL: Record<AdminRole, string> = { owner: 'Owner', team: 'Team' };

export const PERMISSIONS: { label: string; roles: readonly AdminRole[] }[] = [
  { label: 'Campaigns, briefs, creators and brands', roles: ['owner', 'team'] },
  { label: 'Offers, fees and approving work', roles: ['owner', 'team'] },
  { label: 'Send back invoices and record payments', roles: ['owner', 'team'] },
  { label: 'Lists used in forms', roles: ['owner', 'team'] },
  { label: 'Creator PAN and bank details', roles: ['owner'] },
  { label: 'Drop a creator from a campaign', roles: ['owner'] },
  { label: 'System health', roles: ['owner'] },
  { label: 'Add admins and change roles', roles: ['owner'] },
];
