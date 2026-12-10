'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getApprovedCreator } from '@/lib/auth/current';
import { getAdminSession } from '@/lib/admin/guard';
import { runnerDeniedForBrief } from '@/lib/admin/runner';
import { ADMIN_SESSION_ENDED, SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { logBriefEvent } from '@/lib/activity';
import { adminBriefLink, notifyTeam } from '@/lib/notifyTeam';
import { creatorMessageUpdate } from '@/lib/teamUpdates';
import { queueEmail } from '@/lib/email';
import { messageFromBcnEmail } from '@/lib/emails/creator';
import { ROUTES } from '@/lib/routes';

export interface MessageResult {
  ok: boolean;
  message: string;
}

const bodySchema = z.string().trim().min(1, 'Write a message first.').max(4000, 'Keep it under 4,000 characters.');
const NOT_ON = 'Messages aren’t switched on yet. Write to brew@blackcoffee.media instead.';

/**
 * A creator writing to BCN about one of their campaigns. Under their own
 * session: RLS lets an approved creator post only as themselves, only on a
 * campaign they're on (migration 0053). The team hears on Slack and it
 * shows in Admin, Inbox.
 */
export async function sendCreatorMessage(briefId: string, body: string): Promise<MessageResult> {
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const supabase = createClient();
  const { error } = await supabase
    .from('creator_messages')
    .insert({ brief_id: briefId, creator_id: creator.id, author: 'creator', author_email: creator.email, body: parsed.data });
  if (isMissingSchema(error)) return { ok: false, message: NOT_ON };
  if (error) return { ok: false, message: 'We couldn’t send your message. It’s still in the box; try again.' };

  const { data: brief } = await createAdminClient().from('briefs').select('title, brand_id').eq('id', briefId).maybeSingle();
  const link = await adminBriefLink(brief?.brand_id, briefId);
  await notifyTeam(creatorMessageUpdate(creator.full_name, brief?.title ?? 'a campaign', parsed.data, link));
  await logBriefEvent({ briefId, creatorId: creator.id, actor: creator.full_name, summary: `${creator.full_name} wrote to BCN` });

  revalidatePath(ROUTES.creator.briefs);
  return { ok: true, message: 'Sent to BCN.' };
}

/** BCN replying to a creator on a campaign. Emails the creator that there's
 *  a message (the text stays in the portal) and marks theirs as read. */
export async function replyToCreator(briefId: string, creatorId: string, brandId: string, body: string): Promise<MessageResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  { const denied = await runnerDeniedForBrief(createAdminClient(), session, briefId); if (denied) return denied; }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();
  const { error } = await admin
    .from('creator_messages')
    .insert({ brief_id: briefId, creator_id: creatorId, author: 'bcn', author_email: session.email, body: parsed.data });
  if (isMissingSchema(error)) return { ok: false, message: 'Creator messages need migration 0053. Apply it in the Supabase SQL Editor first.' };
  if (error) return { ok: false, message: 'We couldn’t send that. It’s still in the box; try again.' };

  await admin
    .from('creator_messages')
    .update({ read_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .eq('author', 'creator')
    .is('read_at', null);

  const [{ data: creator }, { data: brief }] = await Promise.all([
    admin.from('creators').select('full_name, email').eq('id', creatorId).maybeSingle(),
    admin.from('briefs').select('title').eq('id', briefId).maybeSingle(),
  ]);
  if (creator?.email) {
    const mail = messageFromBcnEmail(creator.full_name, brief?.title ?? 'your campaign');
    queueEmail(creator.email, mail.subject, mail.html, { context: { briefId, creatorId } });
  }
  await logBriefEvent({ briefId, creatorId, actor: session.email, summary: `Wrote to ${creator?.full_name ?? 'a creator'}` });

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.admin.inbox);
  return { ok: true, message: `Sent to ${creator?.full_name ?? 'the creator'}.` };
}

/** Marks a creator's messages on a campaign as read, without replying. */
export async function markCreatorThreadRead(briefId: string, creatorId: string): Promise<MessageResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (await runnerDeniedForBrief(createAdminClient(), session, briefId)) return { ok: false, message: 'Only the campaign’s owner or a Super Admin can do this.' };
  const { error } = await createAdminClient()
    .from('creator_messages')
    .update({ read_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .eq('author', 'creator')
    .is('read_at', null);
  if (error) return { ok: false, message: 'We couldn’t mark that as read. Try again.' };
  revalidatePath(ROUTES.admin.inbox);
  return { ok: true, message: 'Marked as read.' };
}
