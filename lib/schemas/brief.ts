import { z } from 'zod';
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

export const briefDetailsSchema = z.object({
  deliverables: z.string().trim().max(1000).optional().or(z.literal('')),
  estimatedPay: z.string().trim().max(120).optional().or(z.literal('')),
  contentFormat: z.array(z.enum(CONTENT_FORMATS)).default([]),
  deadline: z.string().trim().optional().or(z.literal('')),
  requiredPlatform: z.array(z.enum(SOCIAL_PLATFORMS)).default([]),
});

export type BriefDetailsInput = z.infer<typeof briefDetailsSchema>;
