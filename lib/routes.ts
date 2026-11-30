/**
 * Single place every route in the app is addressed from. /login is the
 * one sign-in page for every role; the older per-role login addresses
 * redirect to it.
 */
export const ROUTES = {
  home: '/',
  login: '/login',
  becomeCreator: '/become-a-creator',
  becomeCreatorApply: '/become-a-creator/apply',
  forBrands: '/for-brands',
  /** The landing page's Brands view, at its own address. */
  brands: '/brands',
  privacy: '/privacy',
  terms: '/terms',
  /** Where a password reset link lands, for creators and brands. */
  resetPassword: '/reset-password',
  forgotPassword: '/forgot-password',
  /** Ends a Supabase session and returns to /login. `?reason=` picks the
   *  message shown there. */
  signOut: '/auth/signout',

  creator: {
    apply: '/become-a-creator/apply',
    createPassword: '/creator/create-password',
    agreement: '/creator/agreement',
    dashboard: '/creator/dashboard',
    /** Shown instead of the portal while an application is in review. */
    waiting: '/creator/waiting',
    profile: '/creator/profile',
    briefs: '/creator/briefs',
    opportunities: '/creator/opportunities',
    settings: '/creator/settings',
    earnings: '/creator/earnings',
    /** Migration 0057: an offer to answer, and a campaign's invoice. */
    offers: '/creator/offers',
    invoices: '/creator/invoices',
    /** Every final video of theirs: brand, campaign, brief, link. */
    videos: '/creator/videos',
  },

  admin: {
    dashboard: '/admin/dashboard',
    /** Migration 0057: brand -> campaign -> briefs -> deals. */
    campaigns: '/admin/campaigns',
    newCampaign: '/admin/campaigns/new',
    payments: '/admin/payments',
    /** Every final video: brand, campaign, brief, link. */
    videos: '/admin/videos',
    creators: '/admin/creators',
    brands: '/admin/brands',
    briefs: '/admin/briefs',
    briefRequests: '/admin/briefs/requests',
    inbox: '/admin/inbox',
    finance: '/admin/finance',
    leads: '/admin/leads',
    settings: '/admin/settings',
    health: '/admin/settings/health',
    lists: '/admin/settings/lists',
    team: '/admin/settings/team',
    setPassword: '/admin/set-password',
  },

  brand: {
    signup: '/brand/signup',
    createPassword: '/brand/create-password',
    home: '/brand/home',
    dashboard: '/brand/dashboard',
    campaigns: '/brand/campaigns',
    videos: '/brand/videos',
    createBrief: '/brand/briefs/new',
    approvals: '/brand/approvals',
    settings: '/brand/settings',
  },
} as const;

/** Where each kind of account lands after signing in, and where a signed-in
 *  person is sent from any login or sign-up page. */
export const HOME_FOR_ROLE = {
  admin: ROUTES.admin.dashboard,
  brand: ROUTES.brand.campaigns,
  creator: ROUTES.creator.dashboard,
} as const;

export type AccountRole = keyof typeof HOME_FOR_ROLE;

/** /login, remembering where the person was going. */
export function loginUrl(next?: string, reason?: string): string {
  const params = new URLSearchParams();
  if (next) params.set('next', next);
  if (reason) params.set('reason', reason);
  const query = params.toString();
  return query ? `${ROUTES.login}?${query}` : ROUTES.login;
}

/** Whether `path` belongs to this role's own portal, so a `next` taken
 *  from the address bar can't send a brand into the creator portal. */
export function isPathForRole(path: string, role: AccountRole): boolean {
  const prefix = role === 'admin' ? '/admin/' : role === 'brand' ? '/brand/' : '/creator/';
  return path.startsWith(prefix);
}

/** A brief's creators step, in admin. */
export const addCreatorsPath = (campaignId: string, briefId: string) => `${ROUTES.admin.campaigns}/${campaignId}/briefs/${briefId}/creators`;

/** A brief's own page, in admin. */
export const adminBriefPath = (brandId: string, briefId: string) => `${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`;

/** A brand's campaign page. */
export const brandCampaignPath = (campaignId: string) => `/brand/campaigns/${campaignId}`;

/** A brand's brief page. */
export const brandBriefPath = (briefId: string) => `/brand/briefs/${briefId}`;

/** A creator's campaign page. */
export const creatorCampaignPath = (briefId: string) => `/creator/briefs/${briefId}`;

/** Migration 0057: one page for a whole campaign (every brief the creator is on in it). */
export const creatorCampaignOverviewPath = (campaignId: string) => `/creator/campaigns/${campaignId}`;
