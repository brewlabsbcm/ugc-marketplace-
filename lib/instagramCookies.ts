import 'server-only';

/** The Instagram sign-in's state (10 minutes), and an application's claim
 *  on the account it connected (two days, until the application is sent). */
export const IG_STATE_COOKIE = 'bcn_ig_state';
export const IG_CLAIM_COOKIE = 'bcn_ig_claim';
export const IG_STATE_SECONDS = 600;
export const IG_CLAIM_SECONDS = 2 * 86_400;
