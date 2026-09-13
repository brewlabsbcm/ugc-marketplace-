import { z } from 'zod';

/**
 * Payout and identity details. Same rules as the CHECK constraints on
 * creator_payout_details. Nothing in this file is ever logged.
 */

const panSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'PAN is 10 characters, like ABCDE1234F.');

const bankSchema = z.object({
  method: z.literal('bank'),
  accountHolderName: z.string().trim().min(2, 'Account holder name is required.').max(80),
  accountNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{9,18}$/, 'Account number must be 9 to 18 digits only.'),
  confirmAccountNumber: z.string().trim(),
  ifsc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC looks like this: HDFC0001234.'),
  panNumber: panSchema,
});

const upiSchema = z.object({
  method: z.literal('upi'),
  upiId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,64}$/, 'UPI ID looks like this: name@bank.'),
  panNumber: panSchema,
});

export const payoutDetailsSchema = z.discriminatedUnion('method', [bankSchema, upiSchema]).refine(
  (value) => value.method !== 'bank' || value.accountNumber === value.confirmAccountNumber,
  { message: "The two account numbers don't match.", path: ['confirmAccountNumber'] }
);

export type PayoutDetailsInput = z.infer<typeof payoutDetailsSchema>;

/** Never show a full account or PAN back to the browser. */
export function maskTail(value: string | null, visible = 4): string | null {
  if (!value) return null;
  return value.slice(-visible);
}
