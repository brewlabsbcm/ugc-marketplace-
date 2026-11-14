'use server';

import { revalidatePath } from 'next/cache';
import { getApprovedCreator } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { forgetInstagramForCreator } from '@/lib/data/instagram';
import { recordSystemEvent } from '@/lib/health/events';
import { ROUTES } from '@/lib/routes';
import type { ActionResult } from '@/app/actions/auth';

/**
 * A creator disconnects Instagram from their profile: BCN deletes the
 * verified numbers and the access token straight away. The handle they
 * typed on their profile stays; it's theirs. Meta's app review asks for
 * this, next to the data deletion page.
 */
export async function disconnectInstagram(): Promise<ActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };

  try {
    await forgetInstagramForCreator(creator.id);
  } catch (error) {
    await recordSystemEvent('error', 'instagram', 'Couldn’t disconnect Instagram for a creator', { error: String(error) });
    return { ok: false, message: 'We couldn’t disconnect Instagram. Try again in a minute.' };
  }

  revalidatePath(ROUTES.creator.profile);
  return { ok: true, message: 'Instagram disconnected. Its numbers are deleted from BCN.' };
}
