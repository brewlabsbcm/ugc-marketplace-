import 'server-only';
import type { createAdminClient } from '@/lib/supabase/admin';
import { sendEmail } from '@/lib/email';
import { brandResetEmail, brandWelcomeEmail } from '@/lib/emails/brand';
import { ROUTES } from '@/lib/routes';
import { passwordLink } from '@/lib/auth/passwordLink';

/**
 * Emails a brand the link to set its password. Sent when BCN activates a
 * brand that signed up on the site (audit M-6, M-10): signing up no longer
 * gives a working account straight away, and only the real owner of the
 * email can use the link.
 */
export async function sendBrandSetupLink(
  admin: ReturnType<typeof createAdminClient>,
  email: string,
  brandName: string,
  /** 'reset' for a brand that already has a password and lost it. */
  purpose: 'setup' | 'reset' = 'setup'
): Promise<boolean> {
  const next = purpose === 'setup' ? ROUTES.brand.createPassword : ROUTES.resetPassword;
  const actionLink = await passwordLink(admin, email, next);
  if (!actionLink) return false;
  const mail = purpose === 'setup' ? brandWelcomeEmail(brandName, actionLink) : brandResetEmail(brandName, actionLink);
  return sendEmail(email, mail.subject, mail.html);
}
