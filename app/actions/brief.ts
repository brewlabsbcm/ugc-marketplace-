'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { ROUTES } from '@/lib/routes';
import type { BriefDecision } from '@/lib/types';

export interface BriefActionResult {
  ok: boolean;
  message: string;
}

const briefInputSchema = z.object({
  title: z.string().trim().min(2, 'Title is required.').max(120),
  message: z.string().trim().max(4000),
  creatorIds: z.array(z.string().uuid()).min(1, 'Shortlist at least one creator.'),
});

export type BriefFormInput = z.infer<typeof briefInputSchema>;

async function replaceShortlist(briefId: string, creatorIds: string[]) {
  const admin = createAdminClient();
  const { error: deleteError } = await admin.from('brief_creators').delete().eq('brief_id', briefId);
  if (deleteError) throw deleteError;

  const { error: insertError } = await admin
    .from('brief_creators')
    .insert(creatorIds.map((creator_id) => ({ brief_id: briefId, creator_id })));
  if (insertError) throw insertError;
}

export async function createBrief(
  brandId: string,
  input: BriefFormInput
): Promise<BriefActionResult & { briefId?: string }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = briefInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('briefs')
    .insert({
      brand_id: brandId,
      title: parsed.data.title,
      message: parsed.data.message,
      created_by: session.email,
    })
    .select('id')
    .single();

  if (error || !data) return { ok: false, message: 'Could not create the brief.' };

  try {
    await replaceShortlist(data.id, parsed.data.creatorIds);
  } catch {
    return { ok: false, message: 'Brief created, but the shortlist failed to save.' };
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  return { ok: true, message: 'Created.', briefId: data.id };
}

export async function updateBrief(briefId: string, brandId: string, input: BriefFormInput): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = briefInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();
  const { error } = await admin
    .from('briefs')
    .update({ title: parsed.data.title, message: parsed.data.message })
    .eq('id', briefId);

  if (error) return { ok: false, message: 'Could not update the brief.' };

  try {
    await replaceShortlist(briefId, parsed.data.creatorIds);
  } catch {
    return { ok: false, message: 'Brief updated, but the shortlist failed to save.' };
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: 'Saved.' };
}

/** A fresh round for a repeat campaign: same shortlist, decisions reset to
 *  `pending` rather than carried over — a new brief is a new ask. */
export async function duplicateBrief(
  briefId: string,
  brandId: string
): Promise<BriefActionResult & { briefId?: string }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();

  const { data: original, error: fetchError } = await admin
    .from('briefs')
    .select('title, message')
    .eq('id', briefId)
    .maybeSingle();
  if (fetchError || !original) return { ok: false, message: 'Brief not found.' };

  const { data: links, error: linksError } = await admin
    .from('brief_creators')
    .select('creator_id')
    .eq('brief_id', briefId);
  if (linksError) return { ok: false, message: 'Could not read the shortlist.' };

  const { data: created, error: createError } = await admin
    .from('briefs')
    .insert({
      brand_id: brandId,
      title: `${original.title} (copy)`,
      message: original.message,
      created_by: session.email,
    })
    .select('id')
    .single();
  if (createError || !created) return { ok: false, message: 'Could not duplicate the brief.' };

  if (links.length > 0) {
    try {
      await replaceShortlist(
        created.id,
        links.map((l) => l.creator_id)
      );
    } catch {
      return { ok: false, message: 'Brief duplicated, but the shortlist failed to copy.' };
    }
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  return { ok: true, message: 'Duplicated.', briefId: created.id };
}

export async function deleteBrief(briefId: string, brandId: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin.from('briefs').delete().eq('id', briefId);
  if (error) return { ok: false, message: 'Could not delete this brief.' };

  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  return { ok: true, message: 'Deleted.' };
}

/**
 * The single gate that makes a brief (and its whole shortlist) visible to
 * the brand — see the 2026-09-09 entry in DECISIONS.md. One-way: nothing in
 * this app un-shares a brief once it's out, matching how every other
 * decision in this schema is a forward-only stamp, not a toggle.
 */
export async function shareBriefWithBrand(briefId: string, brandId: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin.from('briefs').update({ shared_at: new Date().toISOString() }).eq('id', briefId);
  if (error) return { ok: false, message: 'Could not share this brief.' };

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  return { ok: true, message: 'Shared with the brand.' };
}

/** Admin can override a brand's own accept/reject call — the service-role
 *  client bypasses the trigger that otherwise blocks anyone but the owning
 *  brand or an admin session from touching a decision. */
export async function adminSetDecision(
  briefId: string,
  creatorId: string,
  decision: BriefDecision,
  brandId: string
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_creators')
    .update({ decision })
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId);

  if (error) return { ok: false, message: 'Could not update that decision.' };

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: 'Updated.' };
}

/**
 * Admin's review of a submitted video — the only deliverable review left
 * (see migration 0016; the brand no longer reviews anything here). Approving
 * is final, not a handoff to anyone else. Runs on the service role, which is
 * why this sets every field itself rather than leaning on the resubmission
 * trigger, which only fires for a creator's own update.
 */
export async function adminReviewDeliverable(
  deliverableId: string,
  decision: 'approved' | 'rejected',
  feedback: string | undefined,
  brandId: string,
  briefId: string
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('deliverables')
    .update({
      status: decision,
      rejected_by: decision === 'rejected' ? 'admin' : null,
      feedback: decision === 'rejected' ? (feedback?.trim() || null) : null,
      admin_decided_at: new Date().toISOString(),
    })
    .eq('id', deliverableId);

  if (error) return { ok: false, message: 'Could not save that review.' };

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: 'Reviewed.' };
}

const scriptContentSchema = z.string().trim().min(1, 'Write the script first.').max(4000);

/**
 * Admin writing (or updating) the script for one creator on one brief —
 * the creator never authors this, only reads it (see migration 0016 and the
 * 2026-09-14 correction in DECISIONS.md). Shared straight to `approved`:
 * there's no review step for a script, sharing it IS the action. Upserts on
 * (brief_id, creator_id, type) since that's still a unique constraint.
 */
export async function shareScript(
  briefId: string,
  creatorId: string,
  content: string,
  brandId: string
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = scriptContentSchema.safeParse(content);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const admin = createAdminClient();
  const { data: existing, error: fetchError } = await admin
    .from('deliverables')
    .select('id')
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .eq('type', 'script')
    .maybeSingle();
  if (fetchError) return { ok: false, message: 'Could not check the existing script.' };

  if (existing) {
    const { error } = await admin
      .from('deliverables')
      .update({ content: parsed.data, admin_decided_at: new Date().toISOString() })
      .eq('id', existing.id);
    if (error) return { ok: false, message: 'Could not update the script.' };
  } else {
    const { error } = await admin.from('deliverables').insert({
      brief_id: briefId,
      creator_id: creatorId,
      type: 'script',
      content: parsed.data,
      status: 'approved',
      admin_decided_at: new Date().toISOString(),
    });
    if (error) return { ok: false, message: 'Could not share the script.' };
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.creator.briefs);
  return { ok: true, message: 'Shared.' };
}
