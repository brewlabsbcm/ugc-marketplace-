'use server';

import { setFlash } from '@/lib/flash';
import { z } from 'zod';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isStaffEmail } from '@/lib/admin/staff';
import { signInAdmin } from '@/lib/admin/signIn';
import { HOME_FOR_ROLE, isPathForRole, type AccountRole } from '@/lib/routes';
import { safeNext } from '@/lib/safeRedirect';
import { INVALID_LOGIN_MESSAGE } from '@/lib/auth/messages';
import { ROLE_HINT_COOKIE, createRoleHintToken, roleHintCookieOptions } from '@/lib/admin/session';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import type { ActionResult } from '@/app/actions/auth';

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
  code: z.string().max(12).default(''),
});

/** Where to go after signing in: the page they were sent here from, when
 *  it belongs to their own portal, else their portal's home. */
function landingFor(role: AccountRole, rawNext: FormDataEntryValue | null): string {
  const next = typeof rawNext === 'string' && rawNext ? safeNext(rawNext) : null;
  return next && isPathForRole(next, role) ? next : HOME_FOR_ROLE[role];
}

/**
 * One login, for every role. Admins have no Supabase session (see
 * lib/admin/session.ts); staff emails are signed in by lib/admin/signIn.ts
 * (attempt limits, emailed code, sign-in alert). Everyone else goes through
 * Supabase Auth, and which portal opens is decided by which table (brands
 * or creators) has a row for the login, not by anything the person picked.
 */
export async function unifiedSignIn(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ip = getClientIp(await headers());
  const rateLimit = await checkRateLimit(`login:unified:${ip}`, 10, 600);
  if (!rateLimit.allowed) {
    const minutes = Math.ceil(rateLimit.retryAfterSeconds / 60);
    return { ok: false, message: `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.` };
  }

  const parsed = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    code: formData.get('code') ?? '',
  });
  const invalid: ActionResult = { ok: false, message: INVALID_LOGIN_MESSAGE };
  if (!parsed.success) return invalid;

  const { email, password, code } = parsed.data;

  if (await isStaffEmail(email)) {
    const result = await signInAdmin(email, password, code, { resend: formData.get('resend') === '1' });
    if (!result.ok) return result;
    await setFlash('success', 'Welcome back');
    redirect(landingFor('admin', formData.get('next')));
  }

  const supabase = createClient();
  const { data: signedIn, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !signedIn.user) return invalid;

  const { data: brand } = await supabase
    .from('brands')
    .select('status')
    .eq('auth_user_id', signedIn.user.id)
    .maybeSingle();

  const jar = await cookies();
  if (brand) {
    if (brand.status !== 'active') {
      await supabase.auth.signOut();
      return { ok: false, message: 'This account is turned off. Write to brew@blackcoffee.media if you think that’s a mistake.' };
    }
    jar.set(ROLE_HINT_COOKIE, await createRoleHintToken(signedIn.user.id, 'brand'), roleHintCookieOptions());
    await setFlash('success', 'Welcome back');
    redirect(landingFor('brand', formData.get('next')));
  }

  const { data: creator } = await supabase.from('creators').select('id, status').eq('auth_user_id', signedIn.user.id).maybeSingle();
  if (creator) {
    if (creator.status === 'rejected') {
      await supabase.auth.signOut();
      return { ok: false, message: 'This creator account is closed. Write to brew@blackcoffee.media to rejoin.' };
    }
    jar.set(ROLE_HINT_COOKIE, await createRoleHintToken(signedIn.user.id, 'creator'), roleHintCookieOptions());
    await setFlash('success', 'Welcome back');
    redirect(landingFor('creator', formData.get('next')));
  }

  // Signed in to Supabase but neither table has a matching row for this
  // user — shouldn't happen, but fail closed rather than leave an
  // authenticated session with nowhere valid to land.
  await supabase.auth.signOut();
  return invalid;
}
