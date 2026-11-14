import { Resend } from 'resend';
import { logEmail, type EmailContext } from '@/lib/activity';
import { recordSystemEvent } from '@/lib/health/events';
import { inBackground } from '@/lib/background';

const FROM = process.env.RESEND_FROM_EMAIL || 'blackcoffee network <onboarding@resend.dev>';

/** Where people should write instead of replying (the site's contact address). */
export const SUPPORT_EMAIL = 'brew@blackcoffee.media';

/** Every email comes from a no-reply address (RESEND_FROM_EMAIL), so each
 *  one says where to write instead. */
const NO_REPLY_LINE = `Replies to this email aren’t read. Questions? Write to <a href="mailto:${SUPPORT_EMAIL}" style="color:#8a7f74;">${SUPPORT_EMAIL}</a>, or log in and message BCN.`;
const NO_REPLY_FOOTER = `
  <div style="font-family:-apple-system,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:0 20px 32px;font-size:12px;color:#8a8a8a;">
    This is an automated email, so replies to it aren’t read. Questions? Write to
    <a href="mailto:${SUPPORT_EMAIL}" style="color:#8a8a8a;">${SUPPORT_EMAIL}</a>, or log in and message BCN.
  </div>`;

let client: Resend | null = null;
function getClient(): Resend | null {
  if (client) return client;
  if (!process.env.RESEND_API_KEY) return null;
  client = new Resend(process.env.RESEND_API_KEY);
  return client;
}

/**
 * Fire-and-forget transactional email. Without RESEND_API_KEY set, this is a
 * no-op that just logs — lets the surrounding action (application submit,
 * admin review) succeed and ship well before a Resend account/domain exists,
 * same fallback shape as lib/rate-limit.ts's Upstash gate.
 *
 * Resolves true only when Resend accepted the message. Most callers ignore
 * that; the landing page's contact form reads it so a lead is never told
 * "sent" when it wasn't.
 *
 * Every email is logged (lib/activity.ts, `email_log`), delivered or not,
 * with `context` tying it to a brief, creator or brand when there is one.
 * One that doesn't go out also goes to the health log (Settings → Health).
 */
export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  options: { replyTo?: string; context?: EmailContext; internal?: boolean } = {}
): Promise<boolean> {
  // Internal emails (to BCN owners) are meant to be replied to: no no-reply footer.
  // The layout (lib/emails/layout.ts) has a slot for the no-reply line; older templates get it appended.
  const withFooter = html.includes('<!--bcn-footer-->') ? html.replace('<!--bcn-footer-->', options.internal ? '' : `<br>${NO_REPLY_LINE}`) : html + NO_REPLY_FOOTER;
  const failure = await deliver(to, subject, options.internal ? html.replace('<!--bcn-footer-->', '') : withFooter, options.replyTo);
  const delivered = failure === null;
  await logEmail({ to, subject, delivered, ...options.context });
  if (!delivered) {
    // The recipient's domain only: the full address is in the email log.
    await recordSystemEvent('warning', 'email', `Email not sent: ${failure}`, {
      subject,
      toDomain: to.split('@')[1] ?? null,
      ...options.context,
    });
  }
  return delivered;
}

/** Null when Resend accepted it, otherwise why not. */
async function deliver(to: string, subject: string, html: string, replyTo?: string): Promise<string | null> {
  const resend = getClient();
  if (!resend) {
    console.warn(`[email] RESEND_API_KEY not set, skipping "${subject}" to ${to}`);
    return 'RESEND_API_KEY is not set';
  }

  try {
    const { error } = await resend.emails.send({ from: FROM, to, subject, html, replyTo });
    if (error) {
      console.error(`[email] Resend rejected "${subject}" to ${to}:`, error);
      return `Resend rejected it (${error.name ?? 'error'}: ${error.message ?? 'no message'})`;
    }
    return null;
  } catch (err) {
    console.error(`[email] failed to send "${subject}" to ${to}:`, err);
    return `Could not reach Resend (${err instanceof Error ? err.message : 'unknown error'})`;
  }
}

/**
 * sendEmail, after the response has gone back: for the emails an action
 * sends as a side effect (a creator told their script is ready, a brand
 * told its brief arrived). The action doesn't wait on Resend, and a
 * failure still lands in the email log and System health.
 */
export function queueEmail(...args: Parameters<typeof sendEmail>): void {
  inBackground('email', () => sendEmail(...args));
}
