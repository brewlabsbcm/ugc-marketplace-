import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safeRedirect';
import { loginUrl } from '@/lib/routes';
import type { EmailOtpType } from '@supabase/supabase-js';

const OTP_TYPES = new Set<string>(['recovery', 'invite', 'magiclink', 'signup', 'email', 'email_change']);

/**
 * Where a magic link lands. Exchanges the one-time token for a session
 * cookie, then sends the person on to whatever they were signing in for.
 *
 * Handles two different shapes Supabase can hand back here, since which one
 * arrives depends on dashboard config this app doesn't control at the code
 * level: `token_hash` + `type` is the shape a *customized* email template
 * produces by linking straight here with `{{ .TokenHash }}`; `code` is what
 * Supabase's own *default* `{{ .ConfirmationURL }}` template produces on
 * current projects (PKCE), verified here via `exchangeCodeForSession` so
 * login works without needing that dashboard template edited at all. Only
 * the older implicit-flow default (session in a URL fragment, which never
 * reaches a server route at all) can't be handled here — that one genuinely
 * needs the template changed, since no server code can read a fragment.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get('next'));
  const supabase = createClient();

  const tokenHash = searchParams.get('token_hash');
  if (tokenHash) {
    // Password links (lib/auth/passwordLink) say type=recovery; the type has
    // to match the token or Supabase rejects it. Older links had none.
    const requested = searchParams.get('type');
    const type = requested && OTP_TYPES.has(requested) ? (requested as EmailOtpType) : 'email';
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (error) return NextResponse.redirect(new URL(loginUrl(undefined, 'link_expired'), origin));
    return NextResponse.redirect(new URL(next, origin));
  }

  const code = searchParams.get('code');
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL(loginUrl(undefined, 'link_expired'), origin));
    return NextResponse.redirect(new URL(next, origin));
  }

  // Supabase's own hosted verify step can fail before ever reaching this
  // route, appending its own error/error_description instead of a token —
  // that's a real "link expired/used" case, not a "we got nothing" case.
  const upstreamError = searchParams.get('error_description') ?? searchParams.get('error');
  return NextResponse.redirect(
    new URL(loginUrl(undefined, upstreamError ? 'link_expired' : 'link_broken'), origin)
  );
}
