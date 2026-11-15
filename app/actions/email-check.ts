'use server';

import { headers } from 'next/headers';
import { z } from 'zod';
import { findEmailUse } from '@/lib/emailUse';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const emailSchema = z.string().trim().email().max(254);

/**
 * "Does this email already have an account?", asked as someone fills in the
 * creator application or the brand sign-up, so they hear it while typing and
 * not after sending. One email, one role (lib/emailUse.ts): an admin, a
 * brand or a creator's address can't start another account.
 *
 * It does tell a stranger whether an address is registered, which sign-up
 * used to hide (audit L-3). It says only yes or no, never which role or whose,
 * and it is rate limited per address on the network. The submit still checks
 * on the server, so skipping this check gets nobody past it.
 */
export async function emailHasAccount(email: string): Promise<{ taken: boolean; limited?: boolean }> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return { taken: false };

  const ip = getClientIp(await headers());
  const limit = await checkRateLimit(`emailcheck:${ip}`, 20, 600);
  if (!limit.allowed) return { taken: false, limited: true };

  return { taken: Boolean(await findEmailUse(parsed.data)) };
}
