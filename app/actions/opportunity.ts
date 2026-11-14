'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getApprovedCreator } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { logBriefEvent } from '@/lib/activity';
import { createAdminClient } from '@/lib/supabase/admin';
import { creatorAppliedUpdate } from '@/lib/teamUpdates';
import { adminBriefLink, notifyTeam } from '@/lib/notifyTeam';
import { ROUTES } from '@/lib/routes';
import type { ActionResult } from '@/app/actions/auth';

/**
 * Creator applying to a brief admin has marked open (migration 0025). RLS
 * ("creator applies to open briefs") re-checks both that the brief is
 * actually open and that this creator is approved — this app-level check is
 * just for a clean error message, not the real boundary.
 */
export async function applyToOpportunity(briefId: string, message?: string): Promise<ActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const supabase = createClient();
  const { error } = await supabase.from('brief_applications').insert({
    brief_id: briefId,
    creator_id: creator.id,
    message: message?.trim() || null,
  });

  if (error) {
    if (error.code === '23505') return { ok: false, message: "You've already applied to this one." };
    return { ok: false, message: 'We couldn’t send your application. Try again.' };
  }

  await logBriefEvent({ briefId, creatorId: creator.id, actor: creator.full_name, summary: `${creator.full_name} applied through Find work` });
  const { data: brief } = await createAdminClient().from('briefs').select('title, brand_id').eq('id', briefId).maybeSingle();
  await notifyTeam(
    creatorAppliedUpdate(creator.full_name, brief?.title ?? 'a campaign', message?.trim() || null, await adminBriefLink(brief?.brand_id, briefId))
  );

  revalidatePath(ROUTES.creator.opportunities);
  return { ok: true, message: 'Applied. BCN will let you know if the brand picks you.' };
}
