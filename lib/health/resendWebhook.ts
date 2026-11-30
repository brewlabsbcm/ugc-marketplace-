import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Resend tells us what happened to an email after it accepted it: delivered,
 * bounced, marked as spam, delayed. Our own log only knows Resend accepted
 * it, so without this a message that never reached the inbox looks fine.
 * Resend signs each call the Svix way: HMAC-SHA256 of "id.timestamp.body" with
 * the secret's decoded bytes, sent as "v1,<base64>" (several may be listed).
 */

const FIVE_MINUTES = 5 * 60;

export function verifyResendSignature(secret: string, headers: { id: string | null; timestamp: string | null; signature: string | null }, body: string, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  const { id, timestamp, signature } = headers;
  if (!secret || !id || !timestamp || !signature) return false;
  const sent = Number(timestamp);
  if (!Number.isFinite(sent) || Math.abs(nowSeconds - sent) > FIVE_MINUTES) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest();
  return signature.split(' ').some((part) => {
    const [version, value] = part.split(',');
    if (version !== 'v1' || !value) return false;
    const given = Buffer.from(value, 'base64');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

export interface EmailProblem {
  level: 'error' | 'warning';
  message: string;
  details: Record<string, unknown>;
}

/** The email events that mean a person did not get the message (or may not). Everything else is ignored. */
export function problemFrom(event: { type?: string; data?: { subject?: string; to?: string[]; bounce?: { type?: string; subType?: string; message?: string }; reason?: string } }): EmailProblem | null {
  const data = event.data ?? {};
  // The recipient's domain only: the full address is in our email log.
  const toDomains = (data.to ?? []).map((t) => t.split('@')[1] ?? '').filter(Boolean);
  const details = { subject: data.subject ?? null, toDomain: toDomains[0] ?? null, reason: data.bounce?.message ?? data.bounce?.type ?? data.reason ?? null };
  switch (event.type) {
    case 'email.bounced':
      return { level: 'error', message: `Email bounced: ${data.bounce?.type ?? 'the address did not accept it'}`, details };
    case 'email.failed':
      return { level: 'error', message: `Email failed to send: ${data.reason ?? 'Resend could not deliver it'}`, details };
    case 'email.complained':
      return { level: 'error', message: 'Email marked as spam by the recipient', details };
    case 'email.suppressed':
      return { level: 'warning', message: 'Email not sent: the address is on Resend’s suppression list', details };
    case 'email.delivery_delayed':
      return { level: 'warning', message: 'Email delivery delayed: the inbox has not accepted it yet', details };
    default:
      return null;
  }
}
