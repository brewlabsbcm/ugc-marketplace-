'use server';

import { z } from 'zod';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { verifyAdminPassword } from '@/lib/admin/credentials';
import { ADMIN_SESSION_COOKIE, adminSessionCookieOptions, createAdminSessionToken } from '@/lib/admin/session';
import { ROUTES } from '@/lib/routes';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import type { ActionResult } from '@/app/actions/auth';

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

/**
 * Separate from the creator login actions on purpose: admins never touch
 * Supabase Auth. This checks email + password against the env-var-stored
 * hashes and, on success, issues our own signed session cookie.
 *
 * Tighter rate limit than the other logins — there are exactly two real
 * admin accounts (lib/admin/credentials.ts), which makes this the highest-
 * value brute-force target in the app.
 */
export async function adminSignIn(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ip = getClientIp(headers());
  const rateLimit = await checkRateLimit(`login:admin:${ip}`, 5, 900);
  if (!rateLimit.allowed) {
    const minutes = Math.ceil(rateLimit.retryAfterSeconds / 60);
    return { ok: false, message: `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.` };
  }

  const parsed = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  // Same generic message for a malformed email, an unknown email, and a
  // wrong password — don't tell an attacker which part failed.
  const invalid: ActionResult = { ok: false, message: 'Invalid email or password.' };
  if (!parsed.success) return invalid;

  const { email, password } = parsed.data;
  if (!verifyAdminPassword(email, password)) return invalid;

  const token = await createAdminSessionToken(email);
  cookies().set(ADMIN_SESSION_COOKIE, token, adminSessionCookieOptions());

  redirect(ROUTES.admin.creators);
}

export async function adminSignOut(): Promise<void> {
  cookies().delete(ADMIN_SESSION_COOKIE);
  redirect(ROUTES.admin.login);
}
