'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { getActiveBrand } from '@/lib/auth/current';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { queueEmail } from '@/lib/email';
import { getEnquiryRecipientEmails } from '@/lib/admin/staff';
import { adminLink } from '@/lib/notifyTeam';
import { brandRequestReceivedEmail, brandRequestTeamEmail } from '@/lib/emails/brand-request';
import { failed } from '@/lib/health/events';
import { ROUTES } from '@/lib/routes';
import { CAMPAIGN_REQUEST } from '@/lib/leads';
import type { ActionResult } from '@/app/actions/auth';

const requestSchema = z.object({ message: z.string().trim().min(10, 'Say a little more, at least a sentence.').max(2000, 'Keep it under 2,000 characters.') });

/**
 * "Request a campaign": one box. Brands do not write briefs; BCN does. The
 * request lands in admin's enquiries, linked to the brand, and the people
 * who handle enquiries are emailed.
 */
export async function requestCampaign(message: string): Promise<ActionResult> {
  const brand = await getActiveBrand();
  if (!brand) return { ok: false, message: 'Sign in again to do this.' };
  const parsed = requestSchema.safeParse({ message });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const limit = await checkRateLimit(`brand-request:${brand.id}:${getClientIp(await headers())}`, 5, 3600);
  if (!limit.allowed) return { ok: false, message: 'You have sent several requests in a short time. Try again in a while.' };

  const { error } = await createAdminClient()
    .from('leads')
    .insert({
      name: brand.name,
      brand_name: brand.name,
      email: brand.contact_email ?? 'unknown@invalid',
      services: [CAMPAIGN_REQUEST],
      message: parsed.data.message,
      converted_brand_id: brand.id,
    });
  if (error) return failed('brand', 'We could not send your request. Try again.', error);

  const mail = brandRequestTeamEmail(brand.name, parsed.data.message, await adminLink(ROUTES.admin.leads));
  for (const to of await getEnquiryRecipientEmails()) queueEmail(to, mail.subject, mail.html, { replyTo: brand.contact_email ?? undefined, internal: true, context: { brandId: brand.id } });
  if (brand.contact_email) {
    const received = brandRequestReceivedEmail(brand.name);
    queueEmail(brand.contact_email, received.subject, received.html, { context: { brandId: brand.id } });
  }
  revalidatePath(ROUTES.admin.leads);
  return { ok: true, message: 'Sent. BCN will write the brief with you.' };
}
