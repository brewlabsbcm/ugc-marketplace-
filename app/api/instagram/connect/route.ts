import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { instagramAuthUrl, instagramEnabled } from '@/lib/instagram';
import { createSignedValue, shortCookieOptions } from '@/lib/admin/session';
import { IG_STATE_COOKIE, IG_STATE_SECONDS } from '@/lib/instagramCookies';
import { siteOrigin } from '@/lib/siteUrl';
import { ROUTES } from '@/lib/routes';

/**
 * Starts "Verify with Instagram". `from` says where to come back to: the
 * application (`apply`) or the creator's profile (`profile`). A random
 * state, signed into a short cookie, ties the answer to this browser.
 */
export async function GET(request: NextRequest) {
  const from = request.nextUrl.searchParams.get('from') === 'profile' ? 'profile' : 'apply';
  const back = from === 'profile' ? `${ROUTES.creator.profile}` : ROUTES.becomeCreatorApply;
  if (!instagramEnabled()) return NextResponse.redirect(new URL(`${back}?instagram=unavailable`, request.url));

  const nonce = randomBytes(16).toString('hex');
  const origin = await siteOrigin();
  const response = NextResponse.redirect(instagramAuthUrl(`${origin}/api/instagram/callback`, nonce));
  response.cookies.set(IG_STATE_COOKIE, await createSignedValue('ig_state', `${nonce}:${from}`, IG_STATE_SECONDS), shortCookieOptions(IG_STATE_SECONDS));
  return response;
}
