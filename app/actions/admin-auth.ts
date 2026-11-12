'use server';

import { z } from 'zod';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin/session';
import { recordAdminSignOut } from '@/lib/admin/sessionCutoff';
import { signInAdmin } from '@/lib/admin/signIn';
import { ROUTES } from '@/lib/routes';
import type { ActionResult } from '@/app/actions/auth';

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
  code: z.string().max(12).default(''),
});

/**
 * Separate from the creator login actions on purpose: admins never touch
 * Supabase Auth. lib/admin/signIn.ts checks the password against the
 * env-var-stored hash, the code it emails, and the
 * attempt limits, then issues our own signed session cookie.
 */
export async function adminSignIn(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    code: formData.get('code') ?? '',
  });

  // Same generic message for a malformed email, an unknown email, and a
  // wrong password — don't tell an attacker which part failed.
  if (!parsed.success) return { ok: false, message: 'Invalid email or password.' };

  const { email, password, code } = parsed.data;
  const result = await signInAdmin(email, password, code, { resend: formData.get('resend') === '1' });
  if (!result.ok) return result;

  redirect(ROUTES.admin.creators);
}

export async function adminSignOut(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(ADMIN_SESSION_COOKIE)?.value;
  const session = token ? await verifyAdminSessionToken(token) : null;
  // Ends this person's admin sessions on every browser, not just this one.
  if (session) await recordAdminSignOut(session.email);
  jar.delete(ADMIN_SESSION_COOKIE);
  redirect(ROUTES.admin.login);
}
