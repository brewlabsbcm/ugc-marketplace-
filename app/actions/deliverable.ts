'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getCurrentCreator } from '@/lib/data/creator';
import { logBriefEvent } from '@/lib/activity';
import { ROUTES } from '@/lib/routes';

export interface DeliverableActionResult {
  ok: boolean;
  message: string;
}

const contentSchema = z.string().trim().min(1, 'Write something first.').max(4000);

/**
 * A creator only ever submits a video — the script is admin's to write and
 * share (see app/actions/brief.ts's shareScript, and migration 0016).
 * Runs under the creator's own Supabase session, not the service role.
 * First submission is an insert; every resubmission after a rejection is
 * an update — RLS and guard_deliverable_transition (migration 0016) decide
 * whether either is actually allowed, this just attempts the right one.
 */
export async function submitDeliverable(briefId: string, content: string): Promise<DeliverableActionResult> {
  const creator = await getCurrentCreator();
  if (!creator) return { ok: false, message: 'Not permitted.' };

  const parsed = contentSchema.safeParse(content);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();

  const { data: existing, error: fetchError } = await supabase
    .from('deliverables')
    .select('id')
    .eq('brief_id', briefId)
    .eq('creator_id', creator.id)
    .eq('type', 'video')
    .maybeSingle();
  if (fetchError) return { ok: false, message: 'Could not check the existing submission.' };

  if (existing) {
    const { error } = await supabase.from('deliverables').update({ content: parsed.data }).eq('id', existing.id);
    if (error) return { ok: false, message: 'Could not resubmit — is it actually your turn?' };
  } else {
    const { error } = await supabase.from('deliverables').insert({
      brief_id: briefId,
      creator_id: creator.id,
      type: 'video',
      content: parsed.data,
    });
    if (error) return { ok: false, message: 'The script needs to be shared first.' };
  }

  await logBriefEvent({
    briefId,
    creatorId: creator.id,
    actor: creator.full_name,
    summary: `${creator.full_name} ${existing ? 'sent a new video link' : 'submitted their video'}`,
  });

  revalidatePath(ROUTES.creator.briefs);
  return { ok: true, message: 'Submitted.' };
}
