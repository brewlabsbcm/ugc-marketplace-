import type { BrandInquiryInput } from '@/lib/schemas/brand-inquiry';

/** Everything a visitor typed is escaped before it goes into an email:
 *  this is an unauthenticated public form, and its notification lands in
 *  the team's inbox as HTML. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

const FONT = 'font-family:-apple-system,Helvetica,Arial,sans-serif;';

/** Confirmation to the brand. */
export function brandInquiryReceivedEmail(inquiry: Pick<BrandInquiryInput, 'name' | 'brandName'>) {
  return {
    subject: 'We have your enquiry',
    html: `
      <div style="${FONT}max-width:480px;margin:0 auto;padding:32px 20px;color:#1a1a1a;">
        <p style="font-size:13px;color:#8a8a8a;margin:0 0 24px;">blackcoffee network</p>
        <p style="margin:0 0 16px;">Hi ${escapeHtml(inquiry.name)},</p>
        <p style="margin:0 0 16px;">Thanks for telling us about ${escapeHtml(inquiry.brandName)}. Someone from our team will reply with creator options and a plan for your first batch of content.</p>
        <p style="margin:0;">If anything changes before then, reply to this email.</p>
        <p style="margin:32px 0 0;font-size:13px;color:#8a8a8a;">blackcoffee network</p>
      </div>
    `,
  };
}

/** Internal notification with every field the brand filled in. Reply-to
 *  is set to the brand (see the action), so answering it reaches them. */
export function brandInquiryNotifyTeamEmail(inquiry: BrandInquiryInput) {
  const rows: [string, string][] = [
    ['Name', escapeHtml(inquiry.name)],
    ['Brand', escapeHtml(inquiry.brandName)],
    ['Email', `<a href="mailto:${escapeHtml(inquiry.email)}">${escapeHtml(inquiry.email)}</a>`],
    ['Website', `<a href="${escapeHtml(websiteHref(inquiry.website))}">${escapeHtml(inquiry.website)}</a>`],
    ['Phone', inquiry.phone ? escapeHtml(inquiry.phone) : 'Not given'],
    ['Needs help with', inquiry.services.map(escapeHtml).join(', ')],
    ['Monthly budget', inquiry.budget ? escapeHtml(inquiry.budget) : 'Not given'],
  ];

  return {
    subject: `New campaign enquiry: ${inquiry.brandName}`,
    html: `
      <div style="${FONT}max-width:560px;margin:0 auto;padding:32px 20px;color:#1a1a1a;">
        <p style="font-size:13px;color:#8a8a8a;margin:0 0 20px;">New campaign enquiry from the landing page</p>
        <table style="border-collapse:collapse;width:100%;font-size:15px;">
          ${rows
            .map(
              ([label, value]) =>
                `<tr><td style="padding:8px 16px 8px 0;color:#8a8a8a;vertical-align:top;white-space:nowrap;">${label}</td><td style="padding:8px 0;">${value}</td></tr>`
            )
            .join('')}
        </table>
        ${
          inquiry.message
            ? `<p style="margin:24px 0 8px;color:#8a8a8a;font-size:13px;">Message</p><p style="margin:0;white-space:pre-wrap;">${escapeHtml(inquiry.message)}</p>`
            : ''
        }
      </div>
    `,
  };
}
