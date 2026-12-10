/**
 * Who may do what in Admin: the three roles of docs/BCN_PROTOTYPE_PROMPT.md
 * ("Roles (three)"), in one place and with no imports, so the server actions,
 * the pages, the tests and the Team page read the same table. A button hidden
 * on screen is never the check: every server action calls `can()` or one of
 * the campaign helpers below, and the database refuses the same things again.
 */
export type StaffRole = 'super_admin' | 'finance_hr' | 'executor';

export const STAFF_ROLES: readonly StaffRole[] = ['super_admin', 'finance_hr', 'executor'];

export const STAFF_ROLE_LABEL: Record<StaffRole, string> = {
  super_admin: 'Super Admin',
  finance_hr: 'Finance + HR',
  executor: 'Executor',
};

export type Capability =
  | 'campaigns.view_all'
  | 'campaigns.view_own'
  | 'campaigns.create'
  | 'campaigns.run' // set fees and maximum, negotiate, send offers, review work
  | 'campaigns.drop_or_cancel'
  | 'creators.approve'
  | 'brands.create'
  | 'enquiries.view'
  | 'payments.view_status' // whether a creator is paid
  | 'payments.bank_and_pan' // bank and PAN
  | 'payments.record'
  | 'platform.health'
  | 'staff.manage';

/** The table from the prompt. A capability is listed against every role that has it. */
export const CAPABILITY_ROLES: Record<Capability, readonly StaffRole[]> = {
  'campaigns.view_all': ['super_admin', 'finance_hr'],
  'campaigns.view_own': ['super_admin', 'executor'],
  'campaigns.create': ['super_admin', 'executor'],
  'campaigns.run': ['super_admin', 'executor'],
  'campaigns.drop_or_cancel': ['super_admin', 'executor'],
  'creators.approve': ['super_admin', 'executor'],
  'brands.create': ['super_admin', 'executor'],
  // Not stated in the prompt for Finance + HR; kept to the roles that create brands.
  'enquiries.view': ['super_admin', 'executor'],
  'payments.view_status': ['super_admin', 'finance_hr', 'executor'],
  'payments.bank_and_pan': ['super_admin', 'finance_hr'],
  'payments.record': ['super_admin', 'finance_hr'],
  'platform.health': ['super_admin'],
  'staff.manage': ['super_admin'],
};

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === 'string' && (STAFF_ROLES as readonly string[]).includes(value);
}

export function can(role: StaffRole, capability: Capability): boolean {
  return CAPABILITY_ROLES[capability].includes(role);
}

/** Rows for the Team page: what each capability means in plain words. */
export const PERMISSION_ROWS: { label: string; capability: Capability }[] = [
  { label: 'See every campaign', capability: 'campaigns.view_all' },
  { label: 'Create brands and campaigns', capability: 'campaigns.create' },
  { label: 'Run campaigns: fees, maximum, offers, reviewing work', capability: 'campaigns.run' },
  { label: 'Drop a creator, cancel a campaign', capability: 'campaigns.drop_or_cancel' },
  { label: 'Approve creator applications', capability: 'creators.approve' },
  { label: 'See bank details and PAN, record or return payments', capability: 'payments.bank_and_pan' },
  { label: 'Platform and API health', capability: 'platform.health' },
  { label: 'Add staff and change roles', capability: 'staff.manage' },
];

export interface CampaignScope {
  /** Staff id of the campaign's owner (the person who created it, or accepted a transfer). */
  ownerId: string | null;
}

/**
 * Whether this person can see this campaign at all. Super Admin and Finance +
 * HR see all (Finance + HR view only); an Executor sees only their own.
 */
export function canSeeCampaign(role: StaffRole, staffId: string, campaign: CampaignScope): boolean {
  if (can(role, 'campaigns.view_all')) return true;
  return can(role, 'campaigns.view_own') && campaign.ownerId === staffId;
}

/** Whether this person can run (change) this campaign. Super Admin: any. Executor: own. */
export function canRunCampaign(role: StaffRole, staffId: string, campaign: CampaignScope): boolean {
  if (!can(role, 'campaigns.run')) return false;
  return role === 'super_admin' || campaign.ownerId === staffId;
}

/** Whether this person may drop a creator or cancel this campaign. Same scope as running it. */
export function canDropOrCancel(role: StaffRole, staffId: string, campaign: CampaignScope): boolean {
  if (!can(role, 'campaigns.drop_or_cancel')) return false;
  return role === 'super_admin' || campaign.ownerId === staffId;
}

/** Super Admin sees their own campaigns plus unowned ones in To-do; Executor only their own. */
export function appearsInTodoOf(role: StaffRole, staffId: string, campaign: CampaignScope): boolean {
  if (role === 'finance_hr') return false; // payments and invoices only
  if (role === 'super_admin') return campaign.ownerId === null || campaign.ownerId === staffId;
  return campaign.ownerId === staffId;
}
