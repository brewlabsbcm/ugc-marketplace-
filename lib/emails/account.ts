import { emailLayout, p } from './layout';
import { configuredSiteOrigin } from '@/lib/siteUrl';
import { ROUTES } from '@/lib/routes';

/**
 * Sent to an address that is already registered when someone uses it to
 * apply or sign up again. The form itself shows the same reply as for a
 * new email, so it can't be used to find out who is registered; only the
 * owner of the inbox learns the email is taken.
 */
export function emailAlreadyRegisteredEmail(attempted: 'creator application' | 'brand sign-up') {
  const origin = configuredSiteOrigin();
  return {
    subject: 'Your email is already registered with blackcoffee network',
    html: emailLayout({
      body:
        p(`Someone just used this email for a ${attempted} on blackcoffee network. This email already has an account, so nothing new was created.`) +
        p('If it was you, log in instead. If you have forgotten your password, you can reset it from the log in page.') +
        p('If it wasn’t you, you can ignore this email. Your account has not changed.', true),
      cta: { label: 'Log in', href: `${origin}${ROUTES.login}` },
    }),
  };
}
