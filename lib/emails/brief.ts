import { escapeHtml } from './escape';
import { emailLayout } from './layout';

function wrap(name: string, bodyHtml: string): string {
  return emailLayout({ greeting: name, body: bodyHtml });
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
      ? `<p style="margin:0;">Your brief <strong>${escapeHtml(title)}</strong> is accepted. BCN is finding creators for it.</p>`
      : `<p style="margin:0;">Your brief <strong>${escapeHtml(title)}</strong> was not accepted.${reason ? ' From BCN:' : ''}</p>${reason ? quote(reason) : ''}`;

  return {
    subject: decision === 'approved' ? `Your brief "${title}" is accepted` : `Update on your brief "${title}"`,
    html: wrap(brandName, body),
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
