'use server';

import { headers } from 'next/headers';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { sendEmail } from '@/lib/email';
import { createAdminClient } from '@/lib/supabase/admin';
import { ADMIN_EMAILS } from '@/lib/admin/credentials';
import { brandInquiryReceivedEmail, brandInquiryNotifyTeamEmail } from '@/lib/emails/brand-inquiry';
import { brandInquirySchema, type BrandInquiryInput } from '@/lib/schemas/brand-inquiry';
import type { SubmitResult } from '@/app/actions/application';

const RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW_SECONDS = 600;
const CONTACT_EMAIL = 'brew@blackcoffee.media';

/**
 * The landing page's "Start a campaign" form. Public and unauthenticated.
 * The enquiry is saved as a lead (admin's Brands & Briefs → Leads,
 * migration 0042), then emailed to the team with reply-to set to the
 * brand, and a confirmation goes to the brand.
 *
 * Success is reported if the lead was saved or the team's email was
 * accepted. Only if both failed is the brand told so and given the address
 * to write to directly, rather than a "sent" that went nowhere.
 */
export async function submitBrandInquiry(input: BrandInquiryInput): Promise<SubmitResult> {
  const ip = getClientIp(await headers());
  const rateLimit = await checkRateLimit(`brand-inquiry:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_SECONDS);
  if (!rateLimit.allowed) {
    const minutes = Math.ceil(rateLimit.retryAfterSeconds / 60);
    return { ok: false, message: `Too many enquiries from this connection. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.` };
  }

  const parsed = brandInquirySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const inquiry = parsed.data;

  // Honeypot filled: a bot. It sees the same success a person would.
  if (inquiry.nickname) {
    return { ok: true, message: 'Enquiry sent.' };
  }

  const { error: saveError } = await createAdminClient()
    .from('leads')
    .insert({
      name: inquiry.name,
      brand_name: inquiry.brandName,
      email: inquiry.email,
      website: inquiry.website || null,
      phone: inquiry.phone || null,
      services: [...inquiry.services],
      budget: inquiry.budget ?? null,
      message: inquiry.message,
    });
  if (saveError) console.error('[brand-inquiry] could not save the lead:', saveError.message);

  const notify = brandInquiryNotifyTeamEmail(inquiry);
  const delivered = await Promise.all(
    ADMIN_EMAILS.map((to) => sendEmail(to, notify.subject, notify.html, { replyTo: inquiry.email }))
  );

  if (saveError && !delivered.some(Boolean)) {
    return {
      ok: false,
      message: `Your enquiry didn't send. Try again, or email us at ${CONTACT_EMAIL}.`,
    };
  }

  const received = brandInquiryReceivedEmail(inquiry);
  await sendEmail(inquiry.email, received.subject, received.html);

  return { ok: true, message: 'Enquiry sent.' };
}
