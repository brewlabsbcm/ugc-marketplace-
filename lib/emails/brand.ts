import { escapeHtml } from './escape';

/** Same wrap shape as lib/emails/creator.ts and lib/emails/brand-inquiry.ts —
 *  kept as its own small copy rather than a shared import, same reasoning
 *  as brand-inquiry.ts: not worth a shared module for a couple of functions. */
function wrap(name: string, bodyHtml: string, ctaHtml = ''): string {
  return `
    <div style="font-family:-apple-system,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 20px;color:#1a1a1a;">
      <p style="font-size:13px;letter-spacing:0.04em;text-transform:uppercase;color:#8a8a8a;margin:0 0 24px;">blackcoffee. UGC</p>
      <p style="margin:0 0 16px;">Hi ${escapeHtml(name)},</p>
      ${bodyHtml}
      ${ctaHtml}
      <p style="margin:32px 0 0;font-size:13px;color:#8a8a8a;">— BCN</p>
    </div>
  `;
}

/** Sent the moment a brand self-serve-signs-up (app/actions/brand-auth.ts:
 *  brandSignUp) — the account itself is already active, same as a creator's
 *  approval email, but there's no password yet (same shape as creators: no
 *  password at signup, a link sets one up afterward). `setupLink` is a
 *  Supabase recovery link generated server-side, same mechanism as
 *  approvedEmail() in lib/emails/creator.ts. */
export function brandWelcomeEmail(companyName: string, setupLink: string) {
  return {
    subject: 'Welcome to blackcoffee. UGC — set up your account',
    html: wrap(
      companyName,
      `<p style="margin:0 0 24px;">BCN has approved your account. Set a password to log in and start creating briefs — we&rsquo;ll review your first one shortly after you submit it.</p>`,
      `<a href="${escapeHtml(setupLink)}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-size:14px;">Set up my account</a>`
    ),
  };
}

export interface BrandSignedUpDetails {
  companyName: string;
  email: string;
  phone?: string;
}

/** A brand signed up on the site. Its account waits for BCN: activating
 *  it in admin emails the brand its set-up link (audit M-6, M-10). */
export function brandSignedUpNotifyAdminEmail(details: BrandSignedUpDetails) {
  return {
    subject: `New brand signup — ${details.companyName}`,
    html: `
      <div style="font-family:-apple-system,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 20px;color:#1a1a1a;">
        <p style="font-size:13px;letter-spacing:0.04em;text-transform:uppercase;color:#8a8a8a;margin:0 0 20px;">New brand signup</p>
        <p style="margin:0 0 4px;"><strong>${escapeHtml(details.companyName)}</strong></p>
        <p style="margin:0 0 4px;"><a href="mailto:${escapeHtml(details.email)}">${escapeHtml(details.email)}</a></p>
        ${details.phone ? `<p style="margin:0 0 4px;">${escapeHtml(details.phone)}</p>` : ''}
        <p style="margin:16px 0 0;">Waiting for you: check it's a real brand, then open it in admin → Brands and set it to Active. That emails them the link to set their password.</p>
      </div>
    `,
  };
}
