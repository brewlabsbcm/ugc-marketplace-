import { NextResponse, type NextRequest } from 'next/server';
import { expireStaleOffers } from '@/lib/data/campaigns';
import { sendReminders } from '@/lib/data/reminders';

/**
 * Daily (vercel.json): closes offers nobody answered by their deadline, so
 * they stop counting as open, then emails creators their reminders (offers
 * closing, agreements to sign, work due). Vercel calls it with the
 * CRON_SECRET; anyone else gets a 404.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new NextResponse(null, { status: 404 });
  const closed = await expireStaleOffers();
  const reminded = await sendReminders();
  return NextResponse.json({ ok: true, closed, reminded });
}
