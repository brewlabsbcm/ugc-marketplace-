import { z } from 'zod';
import { toRupees } from '@/lib/schemas/money';
import { isRealDate, todayIST } from '@/lib/dates';

/**
 * Campaigns, offers and invoices (migration 0057). Shared by the forms and
 * the server actions so they can't drift.
 */

/** Whole rupees, typed the way people type them: "7000", "7,000", "₹7,000". Letters and other text are refused. */
const rupees = (label: string, min = 0, minMessage = `${label} can't be negative.`) =>
  z.preprocess(
    toRupees,
    z
      .number({ message: `${label} must be a number, like 50,000.` })
      .int(`${label} must be whole rupees.`)
      .min(min, minMessage)
      .max(10_000_000, `${label} looks too large.`)
  );

const optionalRupees = (label: string) => z.preprocess((v) => (v === '' || v === null || v === undefined ? null : v), rupees(label).nullable());

/** A real calendar date, or left blank (which reads as "not set"). */
const isoDate = z
  .string()
  .trim()
  .refine((d) => d === '' || isRealDate(d), 'Pick a real date.')
  .transform((d) => d || undefined)
  .optional();

export const campaignSchema = z
  .object({
  brandId: z.string().uuid('Pick the brand.'),
  name: z.string().trim().min(2, 'Give the campaign a name.').max(120, 'Keep the name under 120 characters.'),
  ownerEmail: z.string().trim().email('Pick who at BCN runs it.').optional().or(z.literal('').transform(() => undefined)),
  startsOn: isoDate,
  dueOn: isoDate,
  // The campaign's one money number, BCN only. Creators are paid their own fees (each deal); a brand never sees any of it.
  budget: optionalRupees('Budget'),
  })
  .refine((v) => !v.startsOn || !v.dueOn || v.dueOn >= v.startsOn, { message: 'Videos can’t be due before the campaign starts.', path: ['dueOn'] });
export type CampaignInput = z.input<typeof campaignSchema>;

export const offerLineSchema = z.object({
  creatorId: z.string().uuid(),
  videos: z.coerce.number().int().min(1, 'At least 1 video.').max(20, 'At most 20 videos per creator.'),
  feePerVideo: rupees('Fee per video', 1, 'Set a fee per video.'),
});
export type OfferLine = z.input<typeof offerLineSchema>;

export const sendOffersSchema = z.object({
  briefId: z.string().uuid(),
  offers: z.array(offerLineSchema).min(1, 'Pick at least one creator.').max(50),
  /** How long creators have to answer. */
  hours: z.coerce.number().int().min(12).max(14 * 24).default(48),
});

export const answerCounterSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('accept') }),
  z.object({
    kind: z.literal('counter'),
    feePerVideo: rupees('Fee per video', 1, 'Set a fee per video.'),
    note: z.string().trim().max(1000).optional(),
    final: z.boolean().default(false),
  }),
  z.object({ kind: z.literal('keep') }),
  z.object({ kind: z.literal('withdraw') }),
]);
export type AnswerCounterInput = z.input<typeof answerCounterSchema>;

export const suggestFeeSchema = z.object({
  briefId: z.string().uuid(),
  feePerVideo: rupees('Your fee per video', 1, 'Set your fee per video.'),
  reason: z.string().trim().min(10, 'Say why in a sentence or two.').max(1000, 'Keep it under 1,000 characters.'),
});

export const invoiceNumberSchema = z
  .string()
  .trim()
  .min(1, 'Give the invoice a number.')
  .max(40, 'Keep the number under 40 characters.')
  .regex(/^[A-Za-z0-9/_.-]+$/, 'Use letters, numbers and / - _ . only.');

export const returnInvoiceSchema = z.object({
  invoiceId: z.string().uuid(),
  reason: z.string().trim().min(5, 'Say what to fix.').max(1000),
});

export const paymentSchema = z.object({
  invoiceId: z.string().uuid(),
  paidOn: z
    .string()
    .refine(isRealDate, 'Pick the date it was paid.')
    .refine((d) => d <= todayIST(), 'The payment date can’t be in the future.'),
  reference: z
    .string()
    .trim()
    .min(4, 'Enter the UTR from the bank.')
    .max(64)
    .regex(/^[A-Za-z0-9 -]+$/, 'A UTR is letters and numbers.'),
});

/** "50,000" or "₹50,000" to 50000; null when empty or not a number. */
export function parseRupees(value: string): number | null {
  const n = toRupees(value);
  return Number.isFinite(n) ? n : null;
}
