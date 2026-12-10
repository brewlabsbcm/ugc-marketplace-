import { escapeHtml } from './escape';
import { emailLayout, p } from './layout';

/** To the team members who handle enquiries: a signed-in brand asked for a campaign. */
export function brandRequestTeamEmail(brandName: string, message: string, link: string) {
  return {
    subject: `${brandName} asked for a campaign`,
    html: emailLayout({
      body:
        p(`${escapeHtml(brandName)} sent a campaign request from their account.`) +
        `<blockquote style="margin:0 0 16px;padding:0 0 0 14px;border-left:3px solid #e9e0d4;color:#3b322b;white-space:pre-wrap;">${escapeHtml(message)}</blockquote>`,
      cta: { label: 'Open enquiries', href: link },
    }),
  };
}

/** To the brand: the request arrived. */
export function brandRequestReceivedEmail(brandName: string) {
  return {
    subject: 'We have your campaign request',
    html: emailLayout({ greeting: brandName, body: p('Thanks. BCN has your request and will write the brief with you. You will hear from us shortly.') }),
  };
}
