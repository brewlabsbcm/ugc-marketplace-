'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getActiveBrand } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { scriptReachedCreator } from '@/lib/data/scripts';
import { logBriefEvent } from '@/lib/activity';
import { adminBriefLink, notifyTeam } from '@/lib/notifyTeam';
import { failed } from '@/lib/health/events';
import { ROUTES } from '@/lib/routes';
import type { ActionResult } from '@/app/actions/auth';

const schema = z
  .object({ deliverableId: z.string().uuid(), approve: z.boolean(), note: z.string().trim().max(1000, 'Keep it under 1,000 characters.') })
  .refine((v) => v.approve || v.note.length >= 3, { message: 'Say what should change.' });

/**
 * The brand approves a script or says what to change. The brand comes from its
 * own session; the database function checks the script is on one of that
 * brand's briefs and still waiting.
 */
export async function answerScript(deliverableId: string, approve: boolean, note: string): Promise<ActionResult> {
  const brand = await getActiveBrand();
  if (!brand) return { ok: false, message: SESSION_ENDED_MESSAGE };
  const parsed = schema.safeParse({ deliverableId, approve, note });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const v = parsed.data;

  const admin = createAdminClient();
  const { error } = await admin.rpc('brand_answer_script', { p_deliverable: v.deliverableId, p_brand: brand.id, p_approve: v.approve, p_note: v.note || null });
  if (error) return error.code === '23514' ? { ok: false, message: error.message } : failed('brief', 'We couldn’t save your answer. Try again.', error);

  const { data: script } = await admin.from('deliverables').select('brief_id, creator_id').eq('id', v.deliverableId).maybeSingle();
  if (script) {
    if (v.approve) {
      const { count } = await admin.from('deliverables').select('id', { count: 'exact', head: true }).eq('brief_id', script.brief_id).eq('creator_id', script.creator_id).eq('type', 'script').eq('status', 'approved');
      await scriptReachedCreator(script.brief_id, script.creator_id, (count ?? 0) <= 1);
    }
    const [{ data: creator }, { data: brief }] = await Promise.all([
      admin.from('creators').select('full_name').eq('id', script.creator_id).maybeSingle(),
      admin.from('briefs').select('title').eq('id', script.brief_id).maybeSingle(),
    ]);
    const who = creator?.full_name ?? 'a creator';
    await logBriefEvent({ briefId: script.brief_id, creatorId: script.creator_id, actor: brand.name, summary: v.approve ? `Approved the script for ${who}` : `Asked for changes to the script for ${who}: "${v.note}"` });
    await notifyTeam({
      title: v.approve ? `${brand.name} approved the script for ${who} (${brief?.title ?? 'a brief'})` : `${brand.name} wants the script for ${who} changed (${brief?.title ?? 'a brief'})`,
      quote: v.approve ? undefined : v.note,
      link: await adminBriefLink(brand.id, script.brief_id),
    });
  }
  revalidatePath(ROUTES.brand.approvals);
  revalidatePath(ROUTES.brand.campaigns);
  revalidatePath(ROUTES.admin.inbox);
  return { ok: true, message: v.approve ? 'Approved. The creator can start.' : 'Sent to BCN. They come back with a new version.' };
}
