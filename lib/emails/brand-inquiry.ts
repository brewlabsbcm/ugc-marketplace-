/** Same wrap shape as lib/emails/creator.ts — kept as its own small copy
 *  rather than a shared import; two templates each isn't worth a shared
 *  module for one function. */
function wrap(name: string, bodyHtml: string): string {
  return `
    <div style="font-family:-apple-system,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 20px;color:#1a1a1a;">
      <p style="font-size:13px;letter-spacing:0.04em;text-transform:uppercase;color:#8a8a8a;margin:0 0 24px;">blackcoffee. UGC</p>
      <p style="margin:0 0 16px;">Hi ${name},</p>
      ${bodyHtml}
      <p style="margin:32px 0 0;font-size:13px;color:#8a8a8a;">— BCN</p>
    </div>
  `;
}

export function brandInquiryReceivedEmail(contactName: string) {
  return {
    subject: "We've got your message",
    html: wrap(
      contactName,
      `<p style="margin:0;">Thanks for reaching out — someone from the BlackCoffee Media team will be in touch shortly.</p>`
    ),
  };
}

export interface BrandInquiryDetails {
  companyName: string;
  contactName: string;
  email: string;
  phone?: string;
  helpType: string;
  businessStatus: string;
  message?: string;
}

/** Internal notification — sent to admin, not a creator/brand template, so
 *  it skips the "Hi {name}" wrap and just dumps the lead's details. */
export function brandInquiryNotifyAdminEmail(details: BrandInquiryDetails) {
  return {
    subject: `New brand inquiry — ${details.companyName}`,
    html: `
      <div style="font-family:-apple-system,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 20px;color:#1a1a1a;">
        <p style="font-size:13px;letter-spacing:0.04em;text-transform:uppercase;color:#8a8a8a;margin:0 0 20px;">New brand inquiry</p>
        <p style="margin:0 0 4px;"><strong>${details.companyName}</strong></p>
        <p style="margin:0 0 4px;">${details.contactName} — <a href="mailto:${details.email}">${details.email}</a></p>
        ${details.phone ? `<p style="margin:0 0 4px;">${details.phone}</p>` : ''}
        <p style="margin:0 0 4px;">${details.helpType}</p>
        <p style="margin:0 0 16px;">${details.businessStatus}</p>
        ${details.message ? `<p style="margin:16px 0 0;white-space:pre-wrap;">${details.message}</p>` : ''}
      </div>
    `,
  };
}
