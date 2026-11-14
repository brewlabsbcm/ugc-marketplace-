import { emailButton, emailLayout } from './layout';

function wrap(name: string, bodyHtml: string, ctaHtml = ''): string {
  return emailLayout({ greeting: name, body: bodyHtml + ctaHtml });
}

/** Sent the moment a brand self-serve-signs-up (app/actions/brand-auth.ts:
 *  brandSignUp) — the account itself is already active, same as a creator's
 *  approval email, but there's no password yet (same shape as creators: no
 *  password at signup, a link sets one up afterward). `setupLink` is a
 *  Supabase recovery link generated server-side, same mechanism as
 *  approvedEmail() in lib/emails/creator.ts. */
export function brandWelcomeEmail(companyName: string, setupLink: string) {
  return {
    subject: 'Your blackcoffee network account is ready',
    html: wrap(
      companyName,
      `<p style="margin:0;">BCN has approved your account. Set a password to log in and send your first brief. BCN reviews every brief before creators see it.</p>`,
      emailButton('Set my password', setupLink)
    ),
  };
}

/** BCN sent a brand a link to choose a new password (Admin, the brand's page). */
export function brandResetEmail(companyName: string, resetLink: string) {
  return {
    subject: 'Set a new password for blackcoffee network',
    html: wrap(
      companyName,
      `<p style="margin:0;">BCN sent you this link to set a new password. It works once, for one hour. If you didn't ask for it, you can ignore this email.</p>`,
      emailButton('Set a new password', resetLink)
    ),
  };
}
