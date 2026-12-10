'use server';

import { getActiveBrand } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { brandMessageUpdate } from '@/lib/teamUpdates';
import { adminBriefLink, notifyTeam } from '@/lib/notifyTeam';
import { logBriefEvent } from '@/lib/activity';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { ROUTES } from '@/lib/routes';

export interface BrandPortalResult {
  ok: boolean;
  message: string;
}

/**
 * The brand replying on a brief's thread with BCN (migration 0042). Written
 * under the brand's own session: RLS only lets a brand post, as itself, on
 * its own briefs. The BCN team is emailed and it lands in admin's Inbox.
 */
export async function sendBriefMessageAsBrand(briefId: string, body: string): Promise<BrandPortalResult> {
  const text = body.trim();
  if (!text) return { ok: false, message: 'Write a message first.' };
  if (text.length > 4000) return { ok: false, message: 'Keep it under 4,000 characters.' };

  const supabase = createClient();
  const brand = await getActiveBrand();
  if (!brand) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const { error } = await supabase
    .from('brief_messages')
    .insert({ brief_id: briefId, author: 'brand', author_email: brand.contact_email, body: text });
  if (isMissingSchema(error)) return { ok: false, message: 'Messages are not switched on yet. Email BCN instead.' };
  if (error) return { ok: false, message: 'Could not send your message. Try again.' };

  const { data: brief } = await supabase.from('briefs').select('title').eq('id', briefId).maybeSingle();
  await notifyTeam(brandMessageUpdate(brand.name, brief?.title ?? 'a brief', text, await adminBriefLink(brand.id, briefId)));
  await logBriefEvent({ briefId, actor: brand.name, summary: `${brand.name} replied on the thread` });

  revalidatePath(ROUTES.brand.dashboard);
  return { ok: true, message: 'Sent to BCN.' };
}
