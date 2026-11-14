import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { readSignedRequest } from '@/lib/instagram';
import { forgetInstagramAccount } from '@/lib/data/instagram';
import { recordSystemEvent } from '@/lib/health/events';
import { siteOrigin } from '@/lib/siteUrl';

export const dynamic = 'force-dynamic';

/**
 * Meta calls this when someone asks for their data to be deleted (the
 * "Data deletion request URL" in the Meta app's Business login settings).
 * BCN deletes it now and answers, as Meta requires, with a page the person
 * can open and a confirmation code.
 */
export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const instagramId = readSignedRequest(form?.get('signed_request')?.toString());
  if (!instagramId || !/^\d+$/.test(instagramId)) return NextResponse.json({ error: 'invalid request' }, { status: 400 });

  const code = randomBytes(6).toString('hex');
  try {
    await forgetInstagramAccount(instagramId);
  } catch (error) {
    await recordSystemEvent('error', 'instagram', 'Couldn’t delete Instagram data on request', { error: String(error), code });
    return NextResponse.json({ error: 'try again' }, { status: 500 });
  }
  return NextResponse.json({ url: `${await siteOrigin()}/instagram-data-deletion?code=${code}`, confirmation_code: code });
}
