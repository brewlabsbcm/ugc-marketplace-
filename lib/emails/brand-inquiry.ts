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

const FONT = 'font-family:-apple-system,Helvetica,Arial,sans-serif;';

/** Confirmation to the brand. */
export function brandInquiryReceivedEmail(inquiry: Pick<BrandInquiryInput, 'name' | 'brandName'>) {
  return {
    subject: "We've received your message",
    html: `
      <div style="${FONT}max-width:480px;margin:0 auto;padding:32px 20px;color:#1a1a1a;">
        <p style="font-size:13px;color:#8a8a8a;margin:0 0 24px;">blackcoffee network</p>
        <p style="margin:0 0 16px;">Hi ${escapeHtml(inquiry.name)},</p>
        <p style="margin:0 0 16px;">Thanks for reaching out about ${escapeHtml(inquiry.brandName)}. We've received your message and will get in touch shortly.</p>
        <p style="margin:0;">If anything changes before then, write to brew@blackcoffee.media.</p>
        <p style="margin:32px 0 0;font-size:13px;color:#8a8a8a;">blackcoffee network</p>
      </div>
    `,
  };
}

function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

/** To BCN's owners only (not the internal team): everything the brand
 *  filled in on the landing page. Reply-to is the brand, so answering it
 *  reaches them. */
export function brandInquiryOwnersEmail(inquiry: BrandInquiryInput, leadsLink: string) {
  const rows: [string, string][] = [
    ['Name', escapeHtml(inquiry.name)],
    ['Brand', escapeHtml(inquiry.brandName)],
    ['Email', `<a href="mailto:${escapeHtml(inquiry.email)}">${escapeHtml(inquiry.email)}</a>`],
    ['Website', inquiry.website ? `<a href="${escapeHtml(websiteHref(inquiry.website))}">${escapeHtml(inquiry.website)}</a>` : 'Not given'],
    ['Phone', inquiry.phone ? escapeHtml(inquiry.phone) : 'Not given'],
    ['Needs help with', inquiry.services.map(escapeHtml).join(', ')],
    ['Monthly budget', inquiry.budget ? escapeHtml(inquiry.budget) : 'Not given'],
  ];
  return {
    subject: `New brand enquiry: ${inquiry.brandName}`,
    html: `
      <div style="${FONT}max-width:560px;margin:0 auto;padding:32px 20px;color:#1a1a1a;">
        <p style="font-size:13px;color:#8a8a8a;margin:0 0 20px;">New enquiry from the landing page. Owners only. Reply to answer the brand directly.</p>
        <table style="border-collapse:collapse;width:100%;font-size:15px;">
          ${rows
            .map(
              ([label, value]) =>
                `<tr><td style="padding:8px 16px 8px 0;color:#8a8a8a;vertical-align:top;white-space:nowrap;">${label}</td><td style="padding:8px 0;">${value}</td></tr>`
            )
            .join('')}
        </table>
        <p style="margin:20px 0 0;white-space:pre-wrap;">${escapeHtml(inquiry.message)}</p>
        <a href="${escapeHtml(leadsLink)}" style="display:inline-block;margin-top:24px;background:#1a1a1a;color:#fff;text-decoration:none;padding:12px 24px;border-radius:6px;font-size:14px;">Open Leads in admin</a>
      </div>
    `,
  };
}

