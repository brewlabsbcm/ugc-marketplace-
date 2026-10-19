import { z } from 'zod';
import { normaliseHandle, validateHandle } from '@/lib/social';

/**
 * Defined once, imported by both the application form and the server action
 * that writes it. The CHECK constraints in supabase/migrations mirror these
 * rules; this layer exists to give a person a useful message before the
 * database refuses the row.
 */

export const TURNAROUNDS = ['48h', '3_5_days', 'week_plus'] as const;
export const RATE_BANDS = ['under_10k', '10k_20k', '20k_plus'] as const;
export const GENDERS = ['female', 'male', 'non_binary', 'prefer_not_to_say'] as const;
export const AGE_GROUPS = ['under_18', '18_24', '25_34', '35_44', '45_plus'] as const;
export const EQUIPMENT = ['smartphone_high_fps', 'lapel_mic', 'ring_light', 'camera_setup'] as const;
export const SHOOT_CAPACITIES = ['1-2 shoots', '3-5 shoots', '6+ shoots'] as const;

export const SOCIAL_PLATFORMS = [
  'instagram',
  'youtube',
  'tiktok',
  'facebook',
  'linkedin',
  'x',
  'snapchat',
  'website',
] as const;

/** A pasted profile URL is reduced to a handle before it is validated, so
 *  the same account entered two different ways stores identically. */
export const socialProfileSchema = z
  .object({
    platform: z.enum(SOCIAL_PLATFORMS),
    handle: z.string().trim().min(1, 'Handle is required.').max(200),
    followerCount: z
      .number()
      .int()
      .min(0)
      .max(1_000_000_000, 'That number looks too high.')
      .nullable()
      .default(null),
  })
  .transform((profile) => ({
    ...profile,
    handle: normaliseHandle(profile.platform, profile.handle),
  }))
  .superRefine((profile, ctx) => {
    const problem = validateHandle(profile.platform, profile.handle);
    if (problem) {
      ctx.addIssue({ code: 'custom', message: problem, path: ['handle'] });
    }
  });

const socialProfilesSchema = z
  .array(socialProfileSchema)
  .min(1, 'Add at least Instagram.')
  .max(SOCIAL_PLATFORMS.length)
  .refine((rows) => rows.some((r) => r.platform === 'instagram'), 'An Instagram handle is required.')
  .refine(
    (rows) => new Set(rows.map((r) => r.platform)).size === rows.length,
    'Each platform only once.'
  );

/** Optional, and capped at three by the same rule the database enforces. */
const sampleLinksSchema = z
  .array(z.string().trim().url('Enter the full link, including https://.'))
  .max(3, 'No more than three.')
  .default([]);

export const creatorApplicationSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(80),
  city: z.string().trim().min(2, 'City is required.').max(60),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ]{10,16}$/, 'Enter a valid phone number.'),
  email: z.string().trim().toLowerCase().email("That email doesn't look right."),
  gender: z.enum(GENDERS, { message: 'Choose one.' }),
  ageGroup: z.enum(AGE_GROUPS, { message: 'Choose your age group.' }),
  referredBy: z.string().trim().max(120).default(''),

  categoryIds: z.array(z.string().uuid()).min(1, 'Choose at least one category.'),
  contentStyles: z.array(z.string()).min(1, 'Choose at least one content style.'),
  languages: z.array(z.string()).min(1, 'Choose at least one language.'),

  equipment: z.array(z.string()).min(1, 'Choose at least one.'),
  turnaround: z.enum(TURNAROUNDS, { message: 'Choose a turnaround.' }),

  socialProfiles: socialProfilesSchema,
  sampleLinks: sampleLinksSchema,
});

export type CreatorApplication = z.infer<typeof creatorApplicationSchema>;
/** What the form holds before Zod transforms it. */
export type CreatorApplicationInput = z.input<typeof creatorApplicationSchema>;

export const creatorProfileSchema = z.object({
  bio: z.string().trim().max(600, 'Keep it under 600 characters.').default(''),
  availability: z.string().trim().max(120).default(''),
  shootCapacity: z.enum(SHOOT_CAPACITIES).nullable().default(null),
  categoryId: z.string().uuid('Choose your category.'),
  contentStyles: z.array(z.string()).min(1, 'Choose at least one content style.'),
  languages: z.array(z.string()).min(1, 'Choose at least one language.'),
  socialProfiles: socialProfilesSchema,
  sampleLinks: sampleLinksSchema,
});

export type CreatorProfile = z.infer<typeof creatorProfileSchema>;
export type CreatorProfileInput = z.input<typeof creatorProfileSchema>;

/**
 * Admin's edit surface for a creator's own row. Categories are plural here:
 * admin manages the full creator_categories set, independent of the single
 * category_id the creator picked at application time.
 */
export const adminCreatorEditSchema = z.object({
  fullName: z.string().trim().min(2, 'Name is required.').max(80),
  city: z.string().trim().min(2, 'City is required.').max(60),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ]{10,16}$/, 'Enter a valid phone number.'),
  email: z.string().trim().toLowerCase().email("That email doesn't look right."),
  gender: z.enum(GENDERS, { message: 'Choose one.' }),
  ageGroup: z.enum(AGE_GROUPS, { message: 'Choose an age group.' }),
  referredBy: z.string().trim().max(120).default(''),

  categoryIds: z.array(z.string().uuid()).min(1, 'Choose at least one category.'),
  contentStyles: z.array(z.string()).min(1, 'Choose at least one content style.'),
  languages: z.array(z.string()).min(1, 'Choose at least one language.'),

  equipment: z.array(z.string()).min(1, 'Choose at least one.'),
  turnaround: z.enum(TURNAROUNDS, { message: 'Choose a turnaround.' }),
  rateBand: z.enum(RATE_BANDS, { message: 'Choose a rate band.' }),

  bio: z.string().trim().max(600, 'Keep it under 600 characters.').default(''),
  availability: z.string().trim().max(120).default(''),
  // A native <select> can only ever submit a string, so "not specified"
  // arrives as '' — normalised to null here rather than in the action,
  // so updateCreatorProfile only ever sees the same ShootCapacity | null
  // shape saveProfile does.
  shootCapacity: z
    .union([z.enum(SHOOT_CAPACITIES), z.literal('')])
    .nullable()
    .default(null)
    .transform((v) => (v ? v : null)),
});

export type AdminCreatorEdit = z.infer<typeof adminCreatorEditSchema>;
export type AdminCreatorEditInput = z.input<typeof adminCreatorEditSchema>;
