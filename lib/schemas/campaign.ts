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
  /** BCN only: what it can spend on creators across the campaign. Left blank, there is none. */
  budget: z.union([z.literal('').transform(() => null), z.null(), z.undefined().transform(() => null), rupees('The budget', 1, 'The budget must be more than zero.')]),
  })
  .refine((v) => !v.startsOn || !v.dueOn || v.dueOn >= v.startsOn, { message: 'Videos can’t be due before the campaign starts.', path: ['dueOn'] });
export type CampaignInput = z.input<typeof campaignSchema>;

export const offerLineSchema = z.object({
  creatorId: z.string().uuid(),
  videos: z.coerce.number({ message: 'Videos must be a whole number.' }).int('Videos must be a whole number.').min(0).max(20, 'At most 20 videos per creator.'),
  feePerVideo: rupees('Fee per video').default(0),
  statics: z.coerce.number({ message: 'Statics must be a whole number.' }).int('Statics must be a whole number.').min(0).max(20, 'At most 20 statics per creator.').default(0),
  feePerStatic: rupees('Fee per static').default(0),
})
  .refine((o) => o.videos + o.statics > 0, { message: 'Each offer needs at least one video or static.', path: ['videos'] })
  .refine((o) => !o.videos || o.feePerVideo >= 1, { message: 'Set a fee per video.', path: ['feePerVideo'] })
  .refine((o) => !o.statics || o.feePerStatic >= 1, { message: 'Set a fee per static.', path: ['feePerStatic'] });
export type OfferLine = z.input<typeof offerLineSchema>;

export const sendOffersSchema = z.object({
  briefId: z.string().uuid(),
  offers: z.array(offerLineSchema).min(1, 'Pick at least one creator.').max(50),
  /** How long creators have to answer. */
  hours: z.coerce.number().int().min(12).max(14 * 24).default(48),
});
export type SendOffersInput = z.input<typeof sendOffersSchema>;

/** Opening a brief to apply: the budget creators see for all of their work on it, and whether they may suggest another. */
export const openToApplySchema = z.object({
  briefId: z.string().uuid(),
  budget: rupees('The budget', 1, 'Set the budget creators apply at.'),
  negotiable: z.boolean(),
});
export type OpenToApplyInput = z.input<typeof openToApplySchema>;

export const answerCounterSchema = z
  .discriminatedUnion('kind', [
  z.object({ kind: z.literal('accept') }),
  z.object({
    kind: z.literal('counter'),
    feePerVideo: rupees('Fee per video').default(0),
    feePerStatic: rupees('Fee per static').default(0),
    note: z.string().trim().max(1000).optional(),
    final: z.boolean().default(false),
  }),
  z.object({ kind: z.literal('keep') }),
  z.object({ kind: z.literal('withdraw') }),
])
  // Which of the two is needed depends on the deal, checked in the action. Nothing at all is never an answer.
  .refine((a) => a.kind !== 'counter' || a.feePerVideo + a.feePerStatic >= 1, { message: 'Set a fee.' });
export type AnswerCounterInput = z.input<typeof answerCounterSchema>;

export const suggestFeeSchema = z.object({
  briefId: z.string().uuid(),
  feePerVideo: rupees('Your fee per video').default(0),
  feePerStatic: rupees('Your fee per static').default(0),
  reason: z.string().trim().min(10, 'Say why in a sentence or two.').max(1000, 'Keep it under 1,000 characters.'),
}).refine((v) => v.feePerVideo + v.feePerStatic >= 1, { message: 'Set your fee.' });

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

export const dropCreatorSchema = z.object({
  campaignId: z.string().uuid(),
  creatorId: z.string().uuid(),
  amount: rupees('The amount owed'),
  reason: z.string().trim().min(5, 'Say why, for the record.').max(500, 'Keep the reason under 500 characters.'),
});
export type DropCreatorInput = z.input<typeof dropCreatorSchema>;

export const settlementSchema = z.object({
  campaignId: z.string().uuid(),
  creatorId: z.string().uuid(),
  paidOn: paymentSchema.shape.paidOn,
  reference: paymentSchema.shape.reference,
});

/** "50,000" or "₹50,000" to 50000; null when empty or not a number. */
export function parseRupees(value: string): number | null {
  const n = toRupees(value);
  return Number.isFinite(n) ? n : null;
}
