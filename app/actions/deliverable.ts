'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getApprovedCreator } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { logBriefEvent } from '@/lib/activity';
import { createAdminClient } from '@/lib/supabase/admin';
import { videoSubmittedUpdate } from '@/lib/teamUpdates';
import { queueEmail } from '@/lib/email';
import { brandVideoSubmittedEmail } from '@/lib/emails/brand';
import { adminBriefLink, notifyTeam } from '@/lib/notifyTeam';
import { ROUTES } from '@/lib/routes';
import { isHttpUrl } from '@/lib/safeUrl';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { campaignHoldMessage } from '@/lib/data/campaigns';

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
export async function submitDeliverable(
  briefId: string,
  content: string,
  /** Which of their videos this is (Video 1, Video 2, ...; migration 0050). */
  slot = 1
): Promise<DeliverableActionResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const parsed = contentSchema.safeParse(content);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  if (!isHttpUrl(parsed.data)) return { ok: false, message: 'Paste the full link to your video, starting with https://' };

  const supabase = createClient();

  const { data: where } = await createAdminClient().from('briefs').select('campaign_id').eq('id', briefId).maybeSingle();
  const held = where?.campaign_id ? await campaignHoldMessage(where.campaign_id) : null;
  if (held) return { ok: false, message: held };

  // How many videos this brief asks each creator for (a column creators can
  // read, migration 0046), so Video 3 can't be sent on a two-video brief.
  const { data: brief } = await supabase.from('briefs').select('videos_needed').eq('id', briefId).maybeSingle();
  const slots = Math.max(1, brief?.videos_needed ?? 1);
  if (!Number.isInteger(slot) || slot < 1 || slot > slots) return { ok: false, message: 'That video is not part of this campaign.' };

  // Every video they've sent, matched to the slot here rather than in the
  // query, so this works before migration 0050 adds `slot` (all slot 1).
  const { data: sent, error: fetchError } = await supabase
    .from('deliverables')
    .select('*')
    .eq('brief_id', briefId)
    .eq('creator_id', creator.id)
    .eq('type', 'video');
  if (fetchError) return { ok: false, message: 'Could not check the existing submission.' };
  const existing = (sent ?? []).find((d) => (d.slot ?? 1) === slot) ?? null;

  if (existing) {
    const { error } = await supabase.from('deliverables').update({ content: parsed.data }).eq('id', existing.id);
    if (error) return { ok: false, message: 'We couldn’t send the new link. Refresh the page: this video may already be with BCN.' };
  } else {
    const { error } = await supabase.from('deliverables').insert({
      brief_id: briefId,
      creator_id: creator.id,
      type: 'video',
      content: parsed.data,
      ...(slot > 1 ? { slot } : {}),
    });
    if (isMissingSchema(error)) return { ok: false, message: 'BCN is still setting up more than one video. Try again soon.' };
    if (error) return { ok: false, message: 'The script needs to be shared first.' };
  }

  await logBriefEvent({
    briefId,
    creatorId: creator.id,
    actor: creator.full_name,
    summary: `${creator.full_name} ${existing ? 'sent a new link for' : 'submitted'} ${slots > 1 ? `Video ${slot}` : 'their video'}`,
  });

  // The team hears about every video to review (Slack).
  const { data: about } = await createAdminClient().from('briefs').select('title, brand_id').eq('id', briefId).maybeSingle();
  await notifyTeam(
    videoSubmittedUpdate(
      creator.full_name,
      about?.title ?? 'a campaign',
      slots > 1 ? `Video ${slot}` : 'their video',
      Boolean(existing),
      await adminBriefLink(about?.brand_id, briefId)
    )
  );

  // The brand sees it now and can comment; BCN's approval is the only gate.
  if (about?.brand_id) {
    const { data: brand } = await createAdminClient().from('brands').select('name, contact_email, status').eq('id', about.brand_id).maybeSingle();
    if (brand?.contact_email && brand.status === 'active') {
      const mail = brandVideoSubmittedEmail(brand.name, about.title ?? 'a campaign', creator.full_name, briefId);
      queueEmail(brand.contact_email, mail.subject, mail.html, { context: { briefId, brandId: about.brand_id, creatorId: creator.id } });
    }
  }

  revalidatePath(ROUTES.creator.briefs);
  revalidatePath(ROUTES.brand.campaigns);
  revalidatePath(`/brand/briefs/${briefId}`);
  return { ok: true, message: 'Submitted.' };
}
