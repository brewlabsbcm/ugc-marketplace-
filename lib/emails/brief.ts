import { escapeHtml } from './escape';
import { emailLayout } from './layout';

function wrap(name: string, bodyHtml: string): string {
  return emailLayout({ greeting: name, body: bodyHtml });
}

export function brandBriefSubmittedEmail(brandName: string) {
  return {
    subject: "We've received your brief",
    html: wrap(
      brandName,
      `<p style="margin:0;">Thanks for sending your brief. BCN will review it and reply here and by email.</p>`
    ),
  };
}

/** A person's message, quoted, escaped for HTML. */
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
      ? `<p style="margin:0;">Your brief <strong>${escapeHtml(title)}</strong> is approved. BCN is now shortlisting creators for it.</p>`
      : `<p style="margin:0;">Your brief <strong>${escapeHtml(title)}</strong> wasn't approved this time.${reason ? ' From BCN:' : " Reach out if you'd like to discuss it."}</p>${reason ? quote(reason) : ''}`;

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
      `<p style="margin:0;">BCN wrote about your brief <strong>${escapeHtml(title)}</strong>:</p>${quote(message)}<p style="margin:16px 0 0;">Reply from the brief in your BCN portal.</p>`
    ),
  };
}
