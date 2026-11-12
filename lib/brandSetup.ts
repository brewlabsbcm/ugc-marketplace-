import 'server-only';
import type { createAdminClient } from '@/lib/supabase/admin';
import { sendEmail } from '@/lib/email';
import { brandWelcomeEmail } from '@/lib/emails/brand';
import { ROUTES } from '@/lib/routes';
import { siteOrigin } from '@/lib/siteUrl';

/**
 * Emails a brand the link to set its password. Sent when BCN activates a
 * brand that signed up on the site (audit M-6, M-10): signing up no longer
 * gives a working account straight away, and only the real owner of the
 * email can use the link.
 */
export async function sendBrandSetupLink(
  admin: ReturnType<typeof createAdminClient>,
  email: string,
  brandName: string
): Promise<boolean> {
  const origin = await siteOrigin();
  const { data: link } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email,
    options: { redirectTo: `${origin}/auth/callback?next=${ROUTES.brand.createPassword}` },
  });
  const actionLink = link?.properties?.action_link;
  if (!actionLink) return false;
  const welcome = brandWelcomeEmail(brandName, actionLink);
  return sendEmail(email, welcome.subject, welcome.html);
}
