import { AGE_GROUPS, EQUIPMENT, GENDERS, RATE_BANDS, TURNAROUNDS } from '@/lib/schemas/creator';

/**
 * Labels for the fixed enums. Categories and content styles are not here:
 * those are BCN-editable and read from the database.
 */

export const GENDER_OPTIONS = [
  { value: GENDERS[0], label: 'Female' },
  { value: GENDERS[1], label: 'Male' },
  { value: GENDERS[2], label: 'Non-Binary / Third Gender' },
  { value: GENDERS[3], label: 'Prefer not to say' },
] as const;

export const AGE_GROUP_OPTIONS = [
  { value: AGE_GROUPS[0], label: 'Under 18' },
  { value: AGE_GROUPS[1], label: '18 – 24' },
  { value: AGE_GROUPS[2], label: '25 – 34' },
  { value: AGE_GROUPS[3], label: '35 – 44' },
  { value: AGE_GROUPS[4], label: '45+' },
] as const;

export const EQUIPMENT_OPTIONS = [
  { value: EQUIPMENT[0], label: 'Smartphone (high FPS)' },
  { value: EQUIPMENT[1], label: 'Lapel Microphone / Wireless Mic' },
  { value: EQUIPMENT[2], label: 'Ring Light / Softbox Lighting' },
  { value: EQUIPMENT[3], label: 'Mirrorless / DSLR Camera Setup' },
] as const;

export const TURNAROUND_OPTIONS = [
  { value: TURNAROUNDS[0], label: '48 hours' },
  { value: TURNAROUNDS[1], label: '3 to 5 days' },
  { value: TURNAROUNDS[2], label: 'A week or more' },
] as const;

export const RATE_BAND_OPTIONS = [
  { value: RATE_BANDS[0], label: 'Under ₹10k' },
  { value: RATE_BANDS[1], label: '₹10k to ₹20k' },
  { value: RATE_BANDS[2], label: '₹20k and up' },
] as const;

export const PLATFORM_LABELS: Record<string, string> = {
  instagram: 'Instagram',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  x: 'X',
  snapchat: 'Snapchat',
  website: 'Website',
};
