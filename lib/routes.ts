/**
 * Single place every route in the app is addressed from. Nothing links to
 * /admin/login except a person typing it directly.
 */
export const ROUTES = {
  home: '/',
  becomeCreator: '/become-a-creator',
  becomeCreatorApply: '/become-a-creator/apply',
  privacy: '/privacy',
  terms: '/terms',

  creator: {
    apply: '/become-a-creator/apply',
    login: '/creator/login',
    forgotPassword: '/creator/forgot-password',
    resetPassword: '/creator/reset-password',
    createPassword: '/creator/create-password',
    dashboard: '/creator/dashboard',
    profile: '/creator/profile',
    briefs: '/creator/briefs',
    settings: '/creator/settings',
  },

  admin: {
    login: '/admin/login',
    dashboard: '/admin/dashboard',
    creators: '/admin/creators',
    approved: '/admin/creators/approved',
    archived: '/admin/creators/archived',
    allCreators: '/admin/creators/all',
    brands: '/admin/brands',
    briefs: '/admin/briefs',
    actionRequired: '/admin/action-required',
    settings: '/admin/settings',
  },

  brand: {
    login: '/brand/login',
    dashboard: '/brand/dashboard',
    approvals: '/brand/approvals',
    settings: '/brand/settings',
  },
} as const;
