'use server';

import { z } from 'zod';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isAllowedAdminEmail, verifyAdminPassword } from '@/lib/admin/credentials';
import { ADMIN_SESSION_COOKIE, adminSessionCookieOptions, createAdminSessionToken } from '@/lib/admin/session';
import { ROUTES } from '@/lib/routes';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import type { ActionResult } from '@/app/actions/auth';

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

/**
 * One login, for every role. Admin has no Supabase session at all (see
 * lib/admin/session.ts) — checked first since it's a fixed two-address
 * allowlist with its own tighter rate limit, the same one /admin/login
 * itself enforces. Everyone else goes through Supabase Auth exactly like
 * /creator/login and /brand/login already do; which dashboard they land on
 * is decided by which table (creators or brands) actually has a row for
 * the account that just signed in, not by anything the person picked.
 */
export async function unifiedSignIn(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ip = getClientIp(headers());
  const rateLimit = await checkRateLimit(`login:unified:${ip}`, 10, 600);
  if (!rateLimit.allowed) {
    const minutes = Math.ceil(rateLimit.retryAfterSeconds / 60);
    return { ok: false, message: `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.` };
  }

  const parsed = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  const invalid: ActionResult = { ok: false, message: 'Invalid email or password.' };
  if (!parsed.success) return invalid;

  const { email, password } = parsed.data;

  if (isAllowedAdminEmail(email)) {
    const adminRateLimit = await checkRateLimit(`login:admin:${ip}`, 5, 900);
    if (!adminRateLimit.allowed) {
      const minutes = Math.ceil(adminRateLimit.retryAfterSeconds / 60);
      return { ok: false, message: `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.` };
    }
    if (!verifyAdminPassword(email, password)) return invalid;

    const token = await createAdminSessionToken(email);
    cookies().set(ADMIN_SESSION_COOKIE, token, adminSessionCookieOptions());
    redirect(ROUTES.admin.creators);
  }

  const supabase = createClient();
  const { data: signedIn, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !signedIn.user) return invalid;

  const { data: brand } = await supabase
    .from('brands')
    .select('status')
    .eq('auth_user_id', signedIn.user.id)
    .maybeSingle();

  if (brand) {
    if (brand.status !== 'active') {
      await supabase.auth.signOut();
      return { ok: false, message: 'This account is inactive. Contact BCN.' };
    }
    redirect(ROUTES.brand.home);
  }

  const { data: creator } = await supabase.from('creators').select('id').maybeSingle();
  if (creator) {
    redirect(ROUTES.creator.dashboard);
  }

  // Signed in to Supabase but neither table has a matching row for this
  // user — shouldn't happen, but fail closed rather than leave an
  // authenticated session with nowhere valid to land.
  await supabase.auth.signOut();
  return invalid;
}
