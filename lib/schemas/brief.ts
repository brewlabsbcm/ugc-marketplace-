import { z } from 'zod';
import { httpUrl } from '@/lib/safeUrl';
import { isRealDate } from '@/lib/dates';
import { SOCIAL_PLATFORMS } from '@/lib/schemas/creator';

/** Shared by admin's brief form and a brand's own create-brief form, same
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

/** A whole number typed into a brief form, or null when the box is empty.
 *  Commas, spaces and ₹ are allowed ("₹1,50,000"); anything else is left
 *  for the schema to reject. */
export function parseWholeNumber(value: string): number | null {
  const cleaned = value.replace(/[,\s₹]/g, '');
  return cleaned === '' ? null : Number(cleaned);
}

/** A whole count the brief asks for (creators, videos), or null when not
 *  set. The form shows only the first message, so each names its field. */
const countField = (field: string, max: number) =>
  z
    .number({ error: `${field}: use a whole number.` })
    .int(`${field}: use a whole number.`)
    .min(1, `${field}: use 1 or more.`)
    .max(max, `${field}: ${max} at most.`)
    .nullable()
    .default(null);

export const briefDetailsSchema = z.object({
  deliverables: z.string().trim().max(1000).optional().or(z.literal('')),
  creatorsNeeded: countField('Number of creators', 500),
  /** What each creator makes, not the brief's total. Up to 20 of each: that is how many upload boxes there are. */
  videosNeeded: countField('Videos per creator', 20),
  staticsNeeded: countField('Statics per creator', 20),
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
  productUnits: countField('Product units', 10000),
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
    statics_needed: d.staticsNeeded,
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
