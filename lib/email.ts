import { Resend } from 'resend';

const FROM = process.env.RESEND_FROM_EMAIL || 'Oddice <onboarding@resend.dev>';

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
 */
export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const resend = getClient();
  if (!resend) {
    console.warn(`[email] RESEND_API_KEY not set — skipping "${subject}" to ${to}`);
    return;
  }

  try {
    const { error } = await resend.emails.send({ from: FROM, to, subject, html });
    if (error) console.error(`[email] Resend rejected "${subject}" to ${to}:`, error);
  } catch (err) {
    console.error(`[email] failed to send "${subject}" to ${to}:`, err);
  }
}
