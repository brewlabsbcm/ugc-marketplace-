'use server';

import { z } from 'zod';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getOwnerSession } from '@/lib/admin/guard';
import { recordSystemEvent } from '@/lib/health/events';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';
import { ROUTES } from '@/lib/routes';
import { postTeamUpdate } from '@/lib/notifyTeam';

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
  if (!z.string().uuid().safeParse(id).success) return { ok: false, message: 'That problem no longer exists. Refresh the page.' };
  const { error } = await createAdminClient()
    .from('system_events')
    .update({ resolved_at: new Date().toISOString(), resolved_by: session.email })
    .eq('id', id)
    .is('resolved_at', null);
  if (error) return { ok: false, message: 'We couldn’t save that. Try again.' };
  revalidatePath(ROUTES.admin.health);
  return { ok: true, message: 'Marked as resolved.' };
}

/** Posts a test update to the team's Slack channel and says whether it
 *  arrived, so an owner can check the connection without waiting for a
 *  real event. */
export async function sendTestTeamUpdate(): Promise<{ ok: boolean; message: string }> {
  const session = await getOwnerSession();
  if (!session) return { ok: false, message: 'Only owners can do this.' };
  if (!process.env.SLACK_UPDATES_WEBHOOK_URL) {
    return { ok: false, message: 'SLACK_UPDATES_WEBHOOK_URL isn’t set in Vercel, so there’s nowhere to post.' };
  }
  const sent = await postTeamUpdate({ title: `Test from System health, sent by ${session.name}. Team updates are working.` });
  return sent
    ? { ok: true, message: 'Test update posted to Slack.' }
    : { ok: false, message: 'Slack didn’t accept it. Check the webhook in Vercel; the attempt is in the log below.' };
}

/** Marks every open problem of one kind as dealt with. */
export async function resolveAllSystemEvents(): Promise<{ ok: boolean; message: string }> {
  const session = await getOwnerSession();
  if (!session) return { ok: false, message: 'Only owners can do this.' };
  const { data, error } = await createAdminClient()
    .from('system_events')
    .update({ resolved_at: new Date().toISOString(), resolved_by: session.email })
    .is('resolved_at', null)
    .select('id');
  if (error) return { ok: false, message: 'We couldn’t save that. Try again.' };
  revalidatePath(ROUTES.admin.health);
  return { ok: true, message: `${data.length} problem${data.length === 1 ? '' : 's'} marked as resolved.` };
}
