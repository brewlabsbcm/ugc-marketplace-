import { z } from 'zod';

/** Mirrors the CHECK constraints in supabase/migrations/0034_creator_shipping_address.sql. */
export const shippingAddressSchema = z.object({
  recipientName: z.string().trim().min(2, 'Enter who this should be addressed to').max(80),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ]{10,16}$/, 'Enter a valid phone number.'),
  addressLine1: z.string().trim().min(2, 'Enter your address').max(160),
  addressLine2: z.string().trim().max(160).optional().or(z.literal('')),
  city: z.string().trim().min(2, 'Enter your city').max(80),
  state: z.string().trim().min(2, 'Enter your state').max(80),
  pincode: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, 'Enter a valid 6-digit PIN code'),
});

export type ShippingAddressInput = z.infer<typeof shippingAddressSchema>;
