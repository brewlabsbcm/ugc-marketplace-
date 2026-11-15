import { z } from 'zod';
import { httpUrl } from '@/lib/safeUrl';
import { isRealDate } from '@/lib/dates';
import { SOCIAL_PLATFORMS } from '@/lib/schemas/creator';

/** Shared by admin's brief form and a brand's own create-brief form — same
 *  fields either way, since an approved brand-submitted brief is meant to
 *  behave identically to an admin-created one from that point on. */

export const CONTENT_FORMATS = ['reel', 'story', 'static_post', 'youtube_short', 'long_form_video', 'other'] as const;

export const CONTENT_FORMAT_LABELS: Record<(typeof CONTENT_FORMATS)[number], string> = {
  reel: 'Reel',
  story: 'Story',
  static_post: 'Static Post',
  youtube_short: 'YouTube Short',
  long_form_video: 'Long-form Video',
  other: 'Other',
};

/** Pay per creator on the brand's create-brief form, picked from a list so
 *  briefs compare like for like. Stored as the label itself in
 *  `estimated_pay`, which admin can still overwrite with free text. */
export const PAY_PER_CREATOR_OPTIONS = [
  'Under ₹5,000',
  '₹5,000 to ₹10,000',
  '₹10,000 to ₹20,000',
  '₹20,000 to ₹35,000',
  '₹35,000 to ₹50,000',
  '₹50,000 and up',
] as const;

/** A whole number typed into a brief form, or null when the box is empty.
 *  Commas, spaces and ₹ are allowed ("₹1,50,000"); anything else is left
 *  for the schema to reject. */
export function parseWholeNumber(value: string): number | null {
  const cleaned = value.replace(/[,\s₹]/g, '');
  return cleaned === '' ? null : Number(cleaned);
}

/** A whole count the brief asks for (creators, videos), or null when not
 *  set. The form shows only the first message, so each names its field. */
const countField = (field: string) =>
  z
    .number({ error: `${field}: use a whole number.` })
    .int(`${field}: use a whole number.`)
    .min(1, `${field}: use 1 or more.`)
    .max(10000, `${field}: that is more than we can take on in one brief.`)
    .nullable()
    .default(null);

export const briefDetailsSchema = z.object({
  deliverables: z.string().trim().max(1000).optional().or(z.literal('')),
  creatorsNeeded: countField('Number of creators'),
  /** Videos each creator makes, not the brief's total. */
  videosNeeded: countField('Videos per creator'),
  /** The brand's maximum budget for the whole brief, in rupees. */
  maxBudget: z
    .number({ error: 'Max budget: use numbers only, e.g. 1,50,000.' })
    .int('Max budget: use whole rupees.')
    .min(0, 'Max budget: use numbers only, e.g. 1,50,000.')
    .max(1_000_000_000, 'Max budget: check the amount.')
    .nullable()
    .default(null),
  estimatedPay: z.string().trim().max(120).optional().or(z.literal('')),
  contentFormat: z.array(z.enum(CONTENT_FORMATS)).default([]),
  deadline: z
    .string()
    .trim()
    .refine((d) => d === '' || isRealDate(d), 'Deadline: pick a real date.')
    .optional()
    .or(z.literal('')),
  requiredPlatform: z.array(z.enum(SOCIAL_PLATFORMS)).default([]),
  /** Whether creators need the brand's product to make the video
   *  (migration 0043), what it is, how many units, and whether it's
   *  returned after the shoot. */
  productNeeded: z.boolean().default(false),
  productDetails: z.string().trim().max(1000, 'Product: keep it under 1,000 characters.').optional().or(z.literal('')),
  productUnits: countField('Product units'),
  productReturn: z.boolean().default(false),
  /** Up to five links the brand wants BCN to see: ads it likes, its
   *  product page, a mood board. Optional. */
  referenceLinks: z
    .array(httpUrl('Reference links: paste a full link, e.g. https://brand.com/product'))
    .max(5, 'Up to five reference links.')
    .default([]),
});

export type BriefDetailsInput = z.infer<typeof briefDetailsSchema>;

/** The whole brief form, the same for a brand sending a brief and for BCN
 *  starting one for a brand (Briefs → New brief): title, what they need,
 *  and every detail above. */
export const briefRequestSchema = z
  .object({
    title: z.string().trim().min(2, 'Title is required.').max(120),
    message: z.string().trim().max(4000),
  })
  .merge(briefDetailsSchema);

export type BriefRequestInput = z.infer<typeof briefRequestSchema>;

/** The briefs columns the brief form writes. */
export function briefRequestColumns(d: BriefRequestInput) {
  return {
    title: d.title,
    message: d.message,
    deliverables: d.deliverables || null,
    creators_needed: d.creatorsNeeded,
    videos_needed: d.videosNeeded,
    max_budget: d.maxBudget,
    estimated_pay: d.estimatedPay || null,
    content_format: d.contentFormat.length > 0 ? d.contentFormat : null,
    deadline: d.deadline || null,
    required_platform: d.requiredPlatform.length > 0 ? d.requiredPlatform : null,
    product_needed: d.productNeeded,
    product_details: d.productNeeded ? d.productDetails || null : null,
    product_units: d.productNeeded ? d.productUnits : null,
    product_return: d.productNeeded ? d.productReturn : false,
    reference_links: d.referenceLinks,
  };
}
