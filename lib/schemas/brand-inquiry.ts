import { z } from 'zod';
import { BUDGETS, SERVICES } from './brand-inquiry-options';

/** Defined once, imported by both the landing page's contact form and the
 *  server action that emails it, the same pattern as lib/schemas/creator.ts. */

export { BUDGETS, SERVICES };

/** A bare domain is fine ("brand.com"); so is a full URL or a social
 *  profile link, for brands that live on Instagram. */
const WEBSITE = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(:\d+)?(\/\S*)?$/i;
const PHONE = /^\+?[\d\s()-]{7,20}$/;

export const brandInquirySchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(200),
  brandName: z.string().trim().min(1, 'Enter your brand name').max(200),
  email: z.string().trim().max(200).email('Enter an email like you@brand.com'),
  website: z.string().trim().max(300).regex(WEBSITE, 'Enter your website, like brand.com'),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine((v) => v === '' || PHONE.test(v), 'Enter a phone number, or leave this empty'),
  services: z.array(z.enum(SERVICES)).min(1, 'Choose at least one'),
  budget: z.enum(BUDGETS).optional(),
  message: z.string().trim().max(4000, 'Keep this under 4,000 characters'),
  /** Honeypot. Hidden from people; bots fill every field they find. A
   *  filled one is dropped without sending anything. */
  nickname: z.string().max(200),
});

export type BrandInquiryInput = z.infer<typeof brandInquirySchema>;
