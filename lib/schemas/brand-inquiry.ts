import { z } from 'zod';

/** Defined once, imported by both the form and the server action that
 *  writes it — same pattern as lib/schemas/creator.ts. */

export const HELP_TYPES = [
  'UGC Content Creation',
  'Creator/Influencer Partnerships',
  'Product Seeding & Gifting',
  'UGC for Paid Ads (Whitelisting/Spark Ads)',
  'Something else',
] as const;

export const BUSINESS_STATUSES = ['Business is currently active', 'Business is not yet active'] as const;

export const brandInquirySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(200),
  companyName: z.string().trim().min(1, 'Company name is required').max(200),
  workEmail: z.string().trim().min(3).max(200).email('Enter a valid email'),
  phone: z.string().trim().min(6, 'Phone number is required').max(20),
  helpType: z.enum(HELP_TYPES, { message: 'Choose one.' }),
  businessStatus: z.enum(BUSINESS_STATUSES, { message: 'Choose one.' }),
  message: z.string().trim().max(4000).optional().or(z.literal('')),
});

export type BrandInquiryInput = z.infer<typeof brandInquirySchema>;
