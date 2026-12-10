import { z } from 'zod';
import { AD_RIGHTS_MONTHS, moneyLinesProblem } from '@/lib/domain/money';
import { scheduleFits } from '@/lib/domain/schedule';
import { todayIST } from '@/lib/dates';

const rupees = (label: string) =>
  z.coerce.number({ message: `${label} must be a number.` }).int(`${label} must be whole rupees.`).min(0, `${label} cannot be negative.`).max(10_000_000, `${label} is too large.`);

/** What BCN sets on a brief: the three money lines, the hidden maximum, and the plan. */
export const briefMoneySchema = z
  .object({
    videos: z.coerce.number().int().min(1, 'At least one video.').max(20, 'At most 20 videos.'),
    contentFeePerVideo: rupees('Content fee'),
    adRightsMonths: z.union([z.literal(''), z.coerce.number().refine((n) => (AD_RIGHTS_MONTHS as readonly number[]).includes(n), 'Ad rights run for 1, 3, 6 or 12 months.')]).default(''),
    adRightsFee: rupees('Ad rights').default(0),
    postingFee: rupees('Posting').default(0),
    /** The most BCN can pay one creator. Empty means none set. */
    maxPerCreator: z.union([z.literal(''), rupees('Maximum')]).default(''),
    finalDeliveryOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick the final delivery date.'),
    approveCreators: z.boolean().default(false),
    approveScripts: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    const months = v.adRightsMonths === '' ? null : (v.adRightsMonths as 1 | 3 | 6 | 12);
    const problem = moneyLinesProblem({ videos: v.videos, contentFeePerVideo: v.contentFeePerVideo, adRightsMonths: months, adRightsFee: months === null ? 0 : v.adRightsFee, postingFee: v.postingFee });
    if (problem) ctx.addIssue({ code: 'custom', message: problem });
    if (v.maxPerCreator !== '' && v.maxPerCreator < 1) ctx.addIssue({ code: 'custom', message: 'The maximum must be at least 1, or leave it empty.' });
  });

export type BriefMoneyInput = z.input<typeof briefMoneySchema>;

/** The final delivery date must leave room for every step. */
export function planDateProblem(finalDeliveryOn: string, previous: string | null): string | null {
  if (previous === finalDeliveryOn) return null;
  const fits = scheduleFits(finalDeliveryOn, todayIST());
  return fits.ok ? null : fits.reason;
}
