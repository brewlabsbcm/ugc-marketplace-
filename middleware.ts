import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/lib/database.types';
import {
  ADMIN_SESSION_COOKIE,
  ROLE_HINT_COOKIE,
  createRoleHintToken,
  roleHintCookieOptions,
  verifyAdminSessionToken,
  verifyRoleHintToken,
  type PortalRole,
} from '@/lib/admin/session';
import { HOME_FOR_ROLE, ROUTES, isPathForRole, loginUrl, type AccountRole } from '@/lib/routes';
import { CSP_REPORT_GROUP, buildCsp, makeNonce, sha256Source } from '@/lib/csp';
import { THEME_BOOT } from '@/lib/themeBoot';
import { THEME_BOOT_SCRIPT } from '@/components/home/theme';

/**
 * Routing by who is signed in. Convenience, not the security boundary:
 * RLS decides what a creator or brand can read, and every admin page and
 * action checks getAdminSession() again in Node.
 *
 * - Signed in: any login, sign-up or apply page sends you to your own home,
 *   and the other portals' pages send you back to yours.
 * - Signed out: a portal page sends you to /login, remembering the page.
 * - The old per-role login addresses all lead to /login.
 *
 * Public pages skip the Supabase session entirely, and a visitor with no
 * session cookie never costs a network call. The session is verified
 * locally (getClaims with the project's ES256 key) and refreshed here only.
 */

/** Pages only for people who aren't signed in. */
const SIGNED_OUT_ONLY = new Set<string>([
  ROUTES.login,
  ROUTES.forgotPassword,
  ROUTES.becomeCreatorApply,
]);

/** Old login addresses, kept so bookmarks and emailed links still work. */
const OLD_LOGINS = new Set<string>(['/creator/login', '/brand/login', '/admin/login']);
/** Pages that moved, kept so old links still work. */
const MOVED: Record<string, string> = {
  '/creator/forgot-password': ROUTES.forgotPassword,
  '/creator/reset-password': ROUTES.resetPassword,
};

/** What an old ?error= from the auth callback means on /login. */
const OLD_ERROR_REASON: Record<string, string> = { expired: 'link_expired', missing_token: 'link_broken' };

/** Reached from an emailed link, with or without a session yet. */
const OPEN_PORTAL_PAGES = new Set<string>([ROUTES.admin.setPassword]);

function hasSupabaseCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'));
}

function portalOf(pathname: string): AccountRole | null {
  if (pathname.startsWith('/admin/') || pathname === '/admin') return 'admin';
  if (pathname.startsWith('/brand/') || pathname === '/brand') return 'brand';
  if (pathname.startsWith('/creator/') || pathname === '/creator') return 'creator';
  return null;
}

function redirectTo(request: NextRequest, path: string, base?: NextResponse): NextResponse {
  const response = NextResponse.redirect(new URL(path, request.url));
  // Carry refreshed session cookies across the redirect.
  base?.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  return response;
}

/** The two inline theme scripts, allowed by hash (worked out once per server). */
let themeHashes: Promise<string[]> | null = null;

/**
 * Every page gets a Content-Security-Policy with a new script nonce
 * (lib/csp.ts). It goes on the request too: that is where Next.js reads the
 * nonce to put on its own scripts.
 */
export async function middleware(request: NextRequest) {
  themeHashes ??= Promise.all([sha256Source(THEME_BOOT), sha256Source(THEME_BOOT_SCRIPT)]);
  const vercelEnv = process.env.VERCEL_ENV;
  const csp = buildCsp({
    nonce: makeNonce(),
    scriptHashes: await themeHashes,
    supabaseOrigin: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    dev: process.env.NODE_ENV !== 'production',
    preview: vercelEnv === 'preview',
    https: vercelEnv === 'production' || vercelEnv === 'preview',
    reportUri: '/api/csp-report',
  });
  request.headers.set('content-security-policy', csp);

  const response = await route(request);
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('Reporting-Endpoints', `${CSP_REPORT_GROUP}="${request.nextUrl.origin}/api/csp-report"`);
  return response;
}

async function route(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;

  if (OLD_LOGINS.has(pathname)) {
    const error = request.nextUrl.searchParams.get('error');
    return redirectTo(request, loginUrl(undefined, error ? OLD_ERROR_REASON[error] ?? 'link_broken' : undefined));
  }
  if (MOVED[pathname]) return redirectTo(request, MOVED[pathname]);
  if (pathname === '/admin' || pathname === '/creator' || pathname === '/brand') {
    return redirectTo(request, loginUrl());
  }
  if (OPEN_PORTAL_PAGES.has(pathname)) return NextResponse.next({ request });

  const portal = portalOf(pathname);
  const signedOutOnly = SIGNED_OUT_ONLY.has(pathname);
  if (!portal && !signedOutOnly) return NextResponse.next({ request });

  const adminToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const adminSession = adminToken ? await verifyAdminSessionToken(adminToken).catch(() => null) : null;

  if (portal === 'admin') {
    if (adminSession) return NextResponse.next({ request });
    return redirectTo(request, loginUrl(`${pathname}${search}`));
  }

  // From here: a brand or creator page, or a signed-out-only page.
  let response = NextResponse.next({ request });
  let role: AccountRole | null = null;
  let userId: string | null = null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anonKey && hasSupabaseCookie(request)) {
    const supabase = createServerClient<Database>(url, anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });

    const { data, error } = await supabase.auth.getClaims().catch((e: unknown) => ({ data: null, error: e }));
    userId = typeof data?.claims?.sub === 'string' ? data.claims.sub : null;
    // The session couldn't be checked (not "isn't there"): let the page
    // decide, so a slow key fetch never sends a signed-in person to /login.
    if (!userId && error) return response;

    if (userId) {
      const hint = request.cookies.get(ROLE_HINT_COOKIE)?.value;
      let portalRole: PortalRole | null = hint ? await verifyRoleHintToken(hint, userId) : null;
      if (!portalRole) {
        const [brand, creator] = await Promise.all([
          supabase.from('brands').select('id').eq('auth_user_id', userId).maybeSingle(),
          supabase.from('creators').select('id').eq('auth_user_id', userId).maybeSingle(),
        ]);
        // The lookup itself failed: let the page decide rather than treat a
        // database hiccup as "no account" and sign the person out.
        if (brand.error || creator.error) return response;
        portalRole = brand.data ? 'brand' : creator.data ? 'creator' : null;
        if (portalRole) {
          response.cookies.set(ROLE_HINT_COOKIE, await createRoleHintToken(userId, portalRole), roleHintCookieOptions());
        }
      }
      role = portalRole;
    }
  }

  if (!role && adminSession) role = 'admin';

  if (signedOutOnly) {
    return role ? redirectTo(request, HOME_FOR_ROLE[role], response) : response;
  }

  // A brand or creator page.
  if (!role) {
    // Signed in to Supabase but no account behind it: clear it rather than
    // bounce between pages.
    if (userId) return redirectTo(request, `${ROUTES.signOut}?reason=no_account`, response);
    return redirectTo(request, loginUrl(`${pathname}${search}`), response);
  }
  if (!isPathForRole(pathname, role)) return redirectTo(request, HOME_FOR_ROLE[role], response);

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|media|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|woff2?|ico|txt|xml)$).*)'],
};
