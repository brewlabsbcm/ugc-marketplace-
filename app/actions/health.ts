'use server';

import { z } from 'zod';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getOwnerSession } from '@/lib/admin/guard';
import { recordSystemEvent } from '@/lib/health/events';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';
import { ROUTES } from '@/lib/routes';

const clientErrorSchema = z.object({
  message: z.string().max(500),
  path: z.string().max(300),
  stack: z.string().max(2000).optional(),
});

/** A page crashed in someone's browser (app/error.tsx). Public, so it's
 *  rate-limited and only short text is kept. */
export async function reportClientError(input: z.input<typeof clientErrorSchema>): Promise<void> {
  const parsed = clientErrorSchema.safeParse(input);
  if (!parsed.success) return;
  const limit = await checkRateLimit(`client-error:${getClientIp(await headers())}`, 20, 3600);
  if (!limit.allowed) return;
  await recordSystemEvent('error', 'browser', parsed.data.message || 'A page crashed in the browser', {
    path: parsed.data.path.split('?')[0],
    stack: parsed.data.stack?.split('\n').slice(0, 6).join('\n') ?? null,
    userAgent: (await headers()).get('user-agent')?.slice(0, 200) ?? null,
  });
}

/** An owner marks a problem dealt with. If it happens again it comes back as a new one. */
export async function resolveSystemEvent(id: string): Promise<{ ok: boolean; message: string }> {
  const session = await getOwnerSession();
  if (!session) return { ok: false, message: 'Only owners can do this.' };
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: 'Not found.' };
  const { error } = await createAdminClient()
    .from('system_events')
    .update({ resolved_at: new Date().toISOString(), resolved_by: session.email })
    .eq('id', id)
    .is('resolved_at', null);
  if (error) return { ok: false, message: 'Could not save that.' };
  revalidatePath(ROUTES.admin.health);
  return { ok: true, message: 'Marked as resolved.' };
}
