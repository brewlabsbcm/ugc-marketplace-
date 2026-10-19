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
