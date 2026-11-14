import { NextResponse, type NextRequest } from 'next/server';
import { readSignedRequest } from '@/lib/instagram';
import { forgetInstagramAccount } from '@/lib/data/instagram';
import { recordSystemEvent } from '@/lib/health/events';

export const dynamic = 'force-dynamic';

/**
 * Meta calls this when someone removes the BCN app from their Instagram
 * (the "Deauthorize callback URL" in the Meta app's Business login
 * settings). BCN stops holding their token and numbers straight away.
 */
export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const instagramId = readSignedRequest(form?.get('signed_request')?.toString());
  if (!instagramId || !/^\d+$/.test(instagramId)) return new NextResponse(null, { status: 400 });

  try {
    await forgetInstagramAccount(instagramId);
  } catch (error) {
    await recordSystemEvent('error', 'instagram', 'Couldn’t delete Instagram data after a disconnect', { error: String(error) });
    return new NextResponse(null, { status: 500 });
  }
  return new NextResponse(null, { status: 200 });
}
