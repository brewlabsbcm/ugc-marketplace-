'use server';

import { headers } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { sendEmail } from '@/lib/email';
import { ADMIN_EMAILS } from '@/lib/admin/credentials';
import { brandInquiryReceivedEmail, brandInquiryNotifyAdminEmail } from '@/lib/emails/brand-inquiry';
import { brandInquirySchema, type BrandInquiryInput } from '@/lib/schemas/brand-inquiry';
import type { SubmitResult } from '@/app/actions/application';

const RATE_LIMIT = 5;
const RATE_LIMIT_WINDOW_SECONDS = 600;

/**
 * Public, unauthenticated lead form on /for-brands. No session exists on
 * either side of this — same "no self-serve account" shape as brand
 * creation, so this goes straight into brand_inquiries via the service-role
 * client rather than through any RLS-scoped write.
 */
export async function submitBrandInquiry(input: BrandInquiryInput): Promise<SubmitResult> {
  const ip = getClientIp(headers());
  const rateLimit = await checkRateLimit(`brand-inquiry:${ip}`, RATE_LIMIT, RATE_LIMIT_WINDOW_SECONDS);
  if (!rateLimit.allowed) {
    const minutes = Math.ceil(rateLimit.retryAfterSeconds / 60);
    return { ok: false, message: `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.` };
  }

  const parsed = brandInquirySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const { name, companyName, workEmail, phone, helpType, businessStatus, message } = parsed.data;
  const admin = createAdminClient();

  const { error } = await admin.from('brand_inquiries').insert({
    company_name: companyName,
    contact_name: name,
    email: workEmail,
    phone,
    help_type: helpType,
    business_status: businessStatus,
    message: message || '',
  });

  if (error) {
    return { ok: false, message: 'Could not send your message right now — please try again shortly.' };
  }

  const received = brandInquiryReceivedEmail(name);
  await sendEmail(workEmail, received.subject, received.html);

  const notify = brandInquiryNotifyAdminEmail({
    companyName,
    contactName: name,
    email: workEmail,
    phone,
    helpType,
    businessStatus,
    message,
  });
  await Promise.all(ADMIN_EMAILS.map((adminEmail) => sendEmail(adminEmail, notify.subject, notify.html)));

  return { ok: true, message: "Thanks — we've got your message and will be in touch shortly." };
}
