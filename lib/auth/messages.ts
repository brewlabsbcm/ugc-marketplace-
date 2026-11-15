/** One reply for every wrong login, whatever the role, so /login can't be
 *  used to find out which emails have accounts or which are staff. */
export const INVALID_LOGIN_MESSAGE = 'That email and password don’t match an account. Check both and try again.';

/** Shown on the creator application and brand sign-up when the email already belongs to an admin, a brand or a creator. */
export const EMAIL_TAKEN_MESSAGE = 'This email already has an account. Log in instead, or use a different email.';

/** A creator or brand action with no usable session behind it: signed
 *  out, or an account that was closed or turned off. */
export const SESSION_ENDED_MESSAGE = 'Your session has ended. Log in again, then try once more. Nothing was changed.';

/** An admin action the signed-in staff member's role doesn't allow. */
export const OWNER_ONLY_MESSAGE = 'Only an owner can do this. Ask Dhruv or Nupur.';

/** An admin action with no valid admin session behind it. */
export const ADMIN_SESSION_ENDED = 'Your admin session has ended. Log in again, then try once more. Nothing was changed.';
