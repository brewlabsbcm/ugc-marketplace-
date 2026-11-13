/**
 * Single place every route in the app is addressed from. Nothing links to
 * /admin/login except a person typing it directly.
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

  creator: {
    apply: '/become-a-creator/apply',
    login: '/creator/login',
    forgotPassword: '/creator/forgot-password',
    resetPassword: '/creator/reset-password',
    createPassword: '/creator/create-password',
    agreement: '/creator/agreement',
    dashboard: '/creator/dashboard',
    profile: '/creator/profile',
    briefs: '/creator/briefs',
    opportunities: '/creator/opportunities',
    settings: '/creator/settings',
  },

  admin: {
    login: '/admin/login',
    dashboard: '/admin/dashboard',
    creators: '/admin/creators',
    brands: '/admin/brands',
    briefs: '/admin/briefs',
    briefRequests: '/admin/briefs/requests',
    inbox: '/admin/inbox',
    leads: '/admin/leads',
    settings: '/admin/settings',
    health: '/admin/settings/health',
    setPassword: '/admin/set-password',
  },

  brand: {
    login: '/brand/login',
    signup: '/brand/signup',
    createPassword: '/brand/create-password',
    home: '/brand/home',
    dashboard: '/brand/dashboard',
    createBrief: '/brand/briefs/new',
    approvals: '/brand/approvals',
    settings: '/brand/settings',
  },
} as const;
