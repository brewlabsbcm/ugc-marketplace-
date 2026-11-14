import type { BrandInquiryInput } from '@/lib/schemas/brand-inquiry';
import { escapeHtml } from './escape';
import { emailLayout, p } from './layout';

/** Confirmation to the brand. Everything a visitor typed is escaped: this
 *  is an unauthenticated public form. */
export function brandInquiryReceivedEmail(inquiry: Pick<BrandInquiryInput, 'name' | 'brandName'>) {
  return {
    subject: "We've received your message",
    html: emailLayout({
      greeting: inquiry.name,
      body:
        p(`Thanks for reaching out about ${escapeHtml(inquiry.brandName)}. We've received your message and will get in touch shortly.`) +
        p('If anything changes before then, write to brew@blackcoffee.media.', true),
    }),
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
    ['Email', `<a href="mailto:${escapeHtml(inquiry.email)}" style="color:#c2560f;">${escapeHtml(inquiry.email)}</a>`],
    ['Website', inquiry.website ? `<a href="${escapeHtml(websiteHref(inquiry.website))}" style="color:#c2560f;">${escapeHtml(inquiry.website)}</a>` : 'Not given'],
    ['Phone', inquiry.phone ? escapeHtml(inquiry.phone) : 'Not given'],
    ['Needs help with', inquiry.services.map(escapeHtml).join(', ')],
    ['Monthly budget', inquiry.budget ? escapeHtml(inquiry.budget) : 'Not given'],
  ];
  const table = `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:15px;">${rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 16px 8px 0;color:#8a7f74;vertical-align:top;white-space:nowrap;border-top:1px solid #f0e9df;">${label}</td><td style="padding:8px 0;border-top:1px solid #f0e9df;">${value}</td></tr>`
    )
    .join('')}</table>`;
  return {
    subject: `New brand enquiry: ${inquiry.brandName}`,
    html: emailLayout({
      body:
        p('<span style="color:#8a7f74;font-size:14px;">New enquiry from the landing page. Owners only. Reply to answer the brand directly.</span>') +
        table +
        `<p style="margin:20px 0 0;white-space:pre-wrap;">${escapeHtml(inquiry.message)}</p>`,
      cta: { label: 'Open Leads in admin', href: leadsLink },
    }),
  };
}
