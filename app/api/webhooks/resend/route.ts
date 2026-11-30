import { NextResponse, type NextRequest } from 'next/server';
import { recordSystemEvent } from '@/lib/health/events';
import { problemFrom, verifyResendSignature } from '@/lib/health/resendWebhook';

/**
 * Resend calls this when an email bounces, is marked as spam or is delayed,
 * so a message that never reached the inbox shows in Settings, Health instead
 * of looking sent. Set up once in Resend, Webhooks: this address, the events
 * bounced, complained, delivery_delayed, failed and suppressed, and copy the
 * signing secret into RESEND_WEBHOOK_SECRET. Unsigned calls are refused.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return new NextResponse(null, { status: 404 });

  const body = await request.text();
  const ok = verifyResendSignature(secret, { id: request.headers.get('svix-id'), timestamp: request.headers.get('svix-timestamp'), signature: request.headers.get('svix-signature') }, body);
  if (!ok) return new NextResponse(null, { status: 401 });

  let event: Parameters<typeof problemFrom>[0];
  try {
    event = JSON.parse(body);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const problem = problemFrom(event);
  if (problem) await recordSystemEvent(problem.level, 'email', problem.message, problem.details);
  return NextResponse.json({ ok: true });
}
