'use server';

import { getActiveBrand } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { logBriefEvent } from '@/lib/activity';
import { getAdminSession } from '@/lib/admin/guard';
import { ROUTES } from '@/lib/routes';
import type { BriefApprovalStatus } from '@/lib/types';
import { brandRespondedUpdate } from '@/lib/teamUpdates';
import { adminBriefLink, notifyTeam } from '@/lib/notifyTeam';

export interface ApprovalActionResult {
  ok: boolean;
  message: string;
}

function revalidateBrief(brandId: string, briefId: string) {
  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
}

/**
 * Admin's "Send to brand for approval" — available from any stage of a
 * creator's journey (see CreatorJourney.tsx). `stageLabel` is just that
 * row's own label, stored as plain text for display; link/details are
 * whatever admin wants the brand to look at.
 */
export async function sendBriefApprovalRequest(
  briefId: string,
  creatorId: string,
  brandId: string,
  stageLabel: string,
  link: string,
  details: string
): Promise<ApprovalActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

  if (!stageLabel.trim()) return { ok: false, message: 'Missing stage label.' };
  if (stageLabel.trim().length > 60) return { ok: false, message: 'Keep the label under 60 characters.' };
  if (link.trim() && (!/^https?:\/\//i.test(link.trim()) || link.trim().length > 1000)) return { ok: false, message: 'Paste a full link, starting with https://' };
  if (details.trim().length > 1000) return { ok: false, message: 'Keep the details under 1,000 characters.' };

  const admin = createAdminClient();
  const { error } = await admin.from('brief_approvals').insert({
    brief_id: briefId,
    creator_id: creatorId,
    stage_label: stageLabel.trim(),
    link: link.trim() || null,
    details: details.trim() || null,
  });

  if (error) return { ok: false, message: 'Could not send that to the brand.' };

  const { data: creator } = await admin.from('creators').select('full_name').eq('id', creatorId).maybeSingle();
  await logBriefEvent({
    briefId,
    creatorId,
    actor: session.email,
    summary: `Sent ${creator?.full_name ?? 'a creator'}'s ${stageLabel.trim().toLowerCase()} to the brand for approval`,
  });

  revalidateBrief(brandId, briefId);
  revalidatePath(ROUTES.brand.approvals);
  revalidatePath(ROUTES.brand.home);
  return { ok: true, message: 'Sent to brand for approval.' };
}

/**
 * Brand's response — RLS (migration 0035) plus the guard trigger is the
 * real boundary: a brand's session can only reach its own briefs' rows,
 * and can only ever move a `pending` row to approved/changes_requested,
 * never edit what admin sent.
 */
export async function respondToApproval(
  approvalId: string,
  decision: Exclude<BriefApprovalStatus, 'pending'>,
  note: string
): Promise<ApprovalActionResult> {
  const supabase = createClient();
  if (!(await getActiveBrand())) return { ok: false, message: SESSION_ENDED_MESSAGE };
  if (decision !== 'approved' && decision !== 'changes_requested') return { ok: false, message: 'Choose approve or decline.' };
  if (note.trim().length > 1000) return { ok: false, message: 'Keep your note under 1,000 characters.' };

  const { data, error } = await supabase
    .from('brief_approvals')
    .update({ status: decision, brand_note: note.trim() || null, responded_at: new Date().toISOString() })
    .eq('id', approvalId)
    .select('id, brief_id, creator_id, stage_label');

  if (error) return { ok: false, message: 'We couldn’t save your response. Try again.' };
  if (!data || data.length === 0) return { ok: false, message: 'This approval was already answered or withdrawn. Refresh to see where it stands.' };

  const row = data[0];
  const { data: creator } = await createAdminClient().from('creators').select('full_name').eq('id', row.creator_id).maybeSingle();
  const isCreatorStage = row.stage_label === 'Creator';
  const what = isCreatorStage ? `${creator?.full_name ?? 'a creator'} for this brief` : `${creator?.full_name ?? 'a creator'}'s ${row.stage_label.toLowerCase()}`;
  await logBriefEvent({
    briefId: row.brief_id,
    creatorId: row.creator_id,
    actor: 'The brand',
    summary:
      decision === 'approved'
        ? `Approved ${what}${note.trim() ? `: "${note.trim()}"` : ''}`
        : isCreatorStage
          ? `Declined ${what}${note.trim() ? `: "${note.trim()}"` : ''}`
          : `Asked for changes on ${what}: "${note.trim()}"`,
  });

  const service = createAdminClient();
  const { data: brief } = await service.from('briefs').select('brand_id, campaign_id').eq('id', row.brief_id).maybeSingle();
  const { data: brand } = brief
    ? await service.from('brands').select('name').eq('id', brief.brand_id).maybeSingle()
    : { data: null };
  await notifyTeam(
    brandRespondedUpdate(
      brand?.name ?? 'The brand',
      what,
      decision === 'approved',
      note.trim() || null,
      await adminBriefLink(brief?.brand_id, row.brief_id)
    )
  );

  revalidatePath(ROUTES.brand.approvals);
  revalidatePath(ROUTES.brand.campaigns);
  revalidatePath(ROUTES.admin.briefs);
  revalidatePath(ROUTES.admin.inbox);
  if (brief?.campaign_id) revalidatePath(`${ROUTES.admin.campaigns}/${brief.campaign_id}`);
  return { ok: true, message: decision === 'approved' ? 'Approved.' : 'Changes requested.' };
}
