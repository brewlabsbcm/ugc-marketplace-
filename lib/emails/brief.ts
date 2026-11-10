/** Same wrap shape as lib/emails/creator.ts and lib/emails/brand-inquiry.ts
 *  — kept as its own small copy rather than a shared import. */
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

export function brandBriefSubmittedEmail(brandName: string) {
  return {
    subject: "We've received your brief",
    html: wrap(
      brandName,
      `<p style="margin:0;">Thanks for submitting a brief — BCN will review it and follow up shortly.</p>`
    ),
  };
}

export interface BriefSubmittedDetails {
  brandName: string;
  title: string;
  message: string;
}

/** Internal notification — sent to admin, skips the "Hi {name}" wrap like
 *  brand-inquiry.ts's admin template does. */
export function adminBriefSubmittedNotifyEmail(details: BriefSubmittedDetails) {
  return {
    subject: `New brief submitted — ${details.brandName}`,
    html: `
      <div style="font-family:-apple-system,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 20px;color:#1a1a1a;">
        <p style="font-size:13px;letter-spacing:0.04em;text-transform:uppercase;color:#8a8a8a;margin:0 0 20px;">Brief awaiting review</p>
        <p style="margin:0 0 4px;"><strong>${details.brandName}</strong></p>
        <p style="margin:0 0 16px;">${details.title}</p>
        <p style="margin:0;white-space:pre-wrap;">${details.message}</p>
      </div>
    `,
  };
}

/** Escaped for HTML: message text comes from a person, not a template. */
function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function quote(text: string): string {
  return `<p style="margin:16px 0 0;padding:12px 16px;border-left:3px solid #d9d9d9;color:#333;white-space:pre-wrap;">${escapeHtml(text)}</p>`;
}

export function brandBriefReviewedEmail(
  brandName: string,
  title: string,
  decision: 'approved' | 'declined',
  reason?: string | null
) {
  const body =
    decision === 'approved'
      ? `<p style="margin:0;">Your brief <strong>${title}</strong> has been approved — BCN will begin shortlisting creators for it.</p>`
      : `<p style="margin:0;">Your brief <strong>${title}</strong> wasn't approved this time.${reason ? ' From BCN:' : " Reach out if you'd like to discuss it."}</p>${reason ? quote(reason) : ''}`;

  return {
    subject: decision === 'approved' ? `Your brief "${title}" is live` : `Update on your brief "${title}"`,
    html: wrap(brandName, body),
  };
}

/** BCN sent a brand's request back to its drafts with questions, before
 *  accepting it (app/actions/brief.ts returnBriefToBrand). */
export function briefReturnedEmail(brandName: string, title: string, note: string) {
  return {
    subject: `BCN has a few questions about "${title}"`,
    html: wrap(
      brandName,
      `<p style="margin:0;">Before we take on <strong>${escapeHtml(title)}</strong>, we need a few things cleared up:</p>${quote(note)}<p style="margin:16px 0 0;">Your brief is back in your drafts in the BCN portal. Update it and send it to us again, or reply from the brief.</p>`
    ),
  };
}

/** BCN wrote to the brand on a brief's thread (admin brief page). */
export function briefMessageToBrandEmail(brandName: string, title: string, message: string) {
  return {
    subject: `BCN sent you a message about "${title}"`,
    html: wrap(
      brandName,
      `<p style="margin:0;">BCN wrote about your brief <strong>${title}</strong>:</p>${quote(message)}<p style="margin:16px 0 0;">Reply from the brief in your BCN portal.</p>`
    ),
  };
}

/** The brand replied on a brief's thread; goes to the BCN team. */
export function briefMessageToBcnEmail(brandName: string, title: string, message: string) {
  return {
    subject: `${brandName} replied about "${title}"`,
    html: wrap('team', `<p style="margin:0;"><strong>${brandName}</strong> wrote on <strong>${title}</strong>:</p>${quote(message)}`),
  };
}
