'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { logBriefEvent } from '@/lib/activity';
import { getAdminSession } from '@/lib/admin/guard';
import { ROUTES } from '@/lib/routes';
import type { BriefApprovalStatus } from '@/lib/types';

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
  if (!session) return { ok: false, message: 'Not permitted.' };

  if (!stageLabel.trim()) return { ok: false, message: 'Missing stage label.' };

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
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: 'Not signed in.' };

  const { data, error } = await supabase
    .from('brief_approvals')
    .update({ status: decision, brand_note: note.trim() || null, responded_at: new Date().toISOString() })
    .eq('id', approvalId)
    .select('id, brief_id, creator_id, stage_label');

  if (error) return { ok: false, message: 'Could not save your response — please try again.' };
  if (!data || data.length === 0) return { ok: false, message: 'Not permitted.' };

  const row = data[0];
  const { data: creator } = await createAdminClient().from('creators').select('full_name').eq('id', row.creator_id).maybeSingle();
  const what = `${creator?.full_name ?? 'a creator'}'s ${row.stage_label.toLowerCase()}`;
  await logBriefEvent({
    briefId: row.brief_id,
    creatorId: row.creator_id,
    actor: 'The brand',
    summary:
      decision === 'approved'
        ? `Approved ${what}${note.trim() ? `: "${note.trim()}"` : ''}`
        : `Asked for changes on ${what}: "${note.trim()}"`,
  });

  revalidatePath(ROUTES.brand.approvals);
  revalidatePath(ROUTES.brand.home);
  return { ok: true, message: decision === 'approved' ? 'Approved.' : 'Changes requested.' };
}
