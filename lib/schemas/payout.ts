import { z } from 'zod';

/** Mirrors the CHECK constraints in supabase/migrations/0024_creator_payout_details.sql. */
export const payoutDetailsSchema = z.object({
  accountHolderName: z.string().trim().min(2, 'Enter the name on the account').max(80),
  bankName: z.string().trim().min(2, 'Enter the bank name').max(80),
  accountNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{9,18}$/, 'Account number should be 9-18 digits'),
  ifsc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid IFSC code'),
  panNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Enter a valid PAN'),
});

export type PayoutDetailsInput = z.infer<typeof payoutDetailsSchema>;

/** What a creator's invoice needs beyond the bank account (migration 0057).
 *  Mirrors the CHECK constraints on creator_payout_details. */
export const invoiceDetailsSchema = z
  .object({
    legalName: z.string().trim().min(2, 'Enter your name as it is on your PAN card').max(120),
    gstRegistered: z.boolean(),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .transform((v) => v || undefined),
    line1: z.string().trim().min(3, 'Enter your address').max(200),
    line2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(2, 'Enter your city').max(80),
    state: z.string().trim().min(2, 'Enter your state').max(80),
    pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, 'A PIN code is 6 digits'),
  })
  .refine((v) => !v.gstRegistered || (v.gstin && /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v.gstin)), {
    message: 'Enter a valid GSTIN, or switch GST off',
    path: ['gstin'],
  });

export type InvoiceDetailsInput = z.input<typeof invoiceDetailsSchema>;
