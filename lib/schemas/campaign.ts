import { z } from 'zod';

/**
 * Campaigns, offers and invoices (migration 0057). Shared by the forms and
 * the server actions so they can't drift.
 */

/** Whole rupees, typed any way people type them: "7000", "7,000", "₹7,000". */
const rupees = (label: string, min = 0, minMessage = `${label} can't be negative.`) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? v.replace(/[^0-9.]/g, '') : v),
    z.coerce
      .number({ message: `${label} must be a number.` })
      .int(`${label} must be whole rupees.`)
      .min(min, minMessage)
      .max(10_000_000, `${label} looks too large.`)
  );

const optionalRupees = (label: string) =>
  z.preprocess((v) => (v === '' || v === null || v === undefined ? null : String(v).replace(/[^0-9]/g, '')), rupees(label).nullable());

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date.')
  .optional()
  .or(z.literal('').transform(() => undefined));

export const campaignSchema = z.object({
  brandId: z.string().uuid('Pick the brand.'),
  name: z.string().trim().min(2, 'Give the campaign a name.').max(120, 'Keep the name under 120 characters.'),
  ownerEmail: z.string().trim().email('Pick who at BCN runs it.').optional().or(z.literal('').transform(() => undefined)),
  startsOn: isoDate,
  dueOn: isoDate,
  creatorBudget: optionalRupees('Budget for creators'),
  brandFee: optionalRupees('What the brand pays'),
});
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
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick the date it was paid.'),
  reference: z
    .string()
    .trim()
    .min(4, 'Enter the UTR from the bank.')
    .max(64)
    .regex(/^[A-Za-z0-9 -]+$/, 'A UTR is letters and numbers.'),
});

/** "50,000" or "₹50,000" to 50000. */
export function parseRupees(value: string): number | null {
  const digits = value.replace(/[^0-9]/g, '');
  return digits ? Number(digits) : null;
}
