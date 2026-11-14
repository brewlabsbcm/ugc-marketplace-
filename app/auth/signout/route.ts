import { NextResponse, type NextRequest } from 'next/server';
import { FLASH_COOKIE } from '@/lib/flash';
import { createClient } from '@/lib/supabase/server';
import { ROLE_HINT_COOKIE } from '@/lib/admin/session';
import { loginUrl } from '@/lib/routes';

const REASONS = new Set(['no_account', 'inactive', 'left', 'signed_out']);

/**
 * Ends a brand or creator session and lands on /login with a reason. Used
 * where a page finds a session with nothing valid behind it (an inactive
 * brand, a creator who left), so the person isn't bounced between pages.
 * Ignored when another site links here, so nobody can be signed out by a
 * stray link.
 */
export async function GET(request: NextRequest) {
  const reason = request.nextUrl.searchParams.get('reason') ?? 'signed_out';
  const target = new URL(loginUrl(undefined, REASONS.has(reason) ? reason : 'signed_out'), request.url);

  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.redirect(new URL(loginUrl(), request.url));
  }

  await createClient()
    .auth.signOut()
    .catch(() => undefined);
  const response = NextResponse.redirect(target);
  response.cookies.delete(ROLE_HINT_COOKIE);
  if (reason === 'signed_out') {
    response.cookies.set(FLASH_COOKIE, JSON.stringify({ kind: 'info', title: 'Logged out', description: 'See you soon.' }), {
      path: '/',
      maxAge: 30,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });
  }
  return response;
}
