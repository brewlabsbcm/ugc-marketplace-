'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorContact } from '@/lib/data/admin';
import { sendEmail } from '@/lib/email';
import { shortlistedEmail, scriptSharedEmail, revisionRequestedEmail, videoApprovedEmail } from '@/lib/emails/creator';
import { brandBriefReviewedEmail } from '@/lib/emails/brief';
import { briefDetailsSchema } from '@/lib/schemas/brief';
import { ROUTES } from '@/lib/routes';
import type { BriefDecision } from '@/lib/types';

export interface BriefActionResult {
  ok: boolean;
  message: string;
}

/** Shortlist is deliberately not part of this — creating/editing a brief's
 *  own fields and curating who's on it are now two separate tabs (Brief vs.
 *  Actions), so they're two separate server actions too (see
 *  updateShortlist below). A brief can exist with nobody shortlisted yet. */
const briefInputSchema = z
  .object({
    title: z.string().trim().min(2, 'Title is required.').max(120),
    message: z.string().trim().max(4000),
    openForApplications: z.boolean().default(false),
    // Empty array means open to every category — same convention the RLS
    // policies use (migration 0032).
    targetCategoryIds: z.array(z.string().uuid()).default([]),
  })
  .merge(briefDetailsSchema);

export type BriefFormInput = z.infer<typeof briefInputSchema>;

/** `''`/empty-array reads as "not set" everywhere these optional fields get
 *  written — same normalisation for create and update, admin and brand. */
function detailColumns(parsed: z.infer<typeof briefDetailsSchema>) {
  return {
    deliverables: parsed.deliverables || null,
    estimated_pay: parsed.estimatedPay || null,
    content_format: parsed.contentFormat.length > 0 ? parsed.contentFormat : null,
    deadline: parsed.deadline || null,
    required_platform: parsed.requiredPlatform.length > 0 ? parsed.requiredPlatform : null,
  };
}

/**
 * Emails only the creators newly added to the shortlist, never one already
 * on it — reading the existing set before the delete+reinsert is what makes
 * that diff possible. On a brand-new brief the existing set is empty, so
 * everyone on it counts as "new" and gets emailed, which is the right
 * behavior for a first shortlist too.
 *
 * Inserted as `decision: 'accepted'` — brands no longer have their own
 * approve/reject step (see app/actions/brand-portal.ts: submitDecision was
 * removed), so admin shortlisting someone here is the whole approval now.
 * `decision` stays a per-row admin override after this (the dropdown next
 * to each shortlisted creator in BriefForm.tsx still calls
 * adminSetDecision below), it just never starts at 'pending' waiting on
 * anyone else.
 */
async function replaceShortlist(briefId: string, briefTitle: string, creatorIds: string[]) {
  const admin = createAdminClient();

  const { data: existingRows } = await admin.from('brief_creators').select('creator_id').eq('brief_id', briefId);
  const existingIds = new Set((existingRows ?? []).map((r) => r.creator_id));
  const newlyAdded = creatorIds.filter((id) => !existingIds.has(id));

  const { error: deleteError } = await admin.from('brief_creators').delete().eq('brief_id', briefId);
  if (deleteError) throw deleteError;

  const { error: insertError } = await admin
    .from('brief_creators')
    .insert(creatorIds.map((creator_id) => ({ brief_id: briefId, creator_id, decision: 'accepted' as const })));
  if (insertError) throw insertError;

  for (const creatorId of newlyAdded) {
    const contact = await getCreatorContact(admin, creatorId);
    if (!contact) continue;
    const { subject, html } = shortlistedEmail(contact.fullName, briefTitle);
    await sendEmail(contact.email, subject, html);
  }
}

/** Empty array = open to every category (delete-all, insert nothing) —
 *  same convention as getBriefTargetCategoryIds and the RLS policies that
 *  actually enforce this (migration 0032). */
async function replaceTargetCategories(briefId: string, categoryIds: string[]) {
  const admin = createAdminClient();

  const { error: deleteError } = await admin.from('brief_target_categories').delete().eq('brief_id', briefId);
  if (deleteError) throw deleteError;

  if (categoryIds.length === 0) return;

  const { error: insertError } = await admin
    .from('brief_target_categories')
    .insert(categoryIds.map((category_id) => ({ brief_id: briefId, category_id })));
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
      open_for_applications: parsed.data.openForApplications,
      ...detailColumns(parsed.data),
    })
    .select('id')
    .single();

  if (error || !data) return { ok: false, message: 'Could not create the brief.' };

  try {
    await replaceTargetCategories(data.id, parsed.data.targetCategoryIds);
  } catch {
    return { ok: false, message: 'Brief created, but its category targeting failed to save.' };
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
    .update({
      title: parsed.data.title,
      message: parsed.data.message,
      open_for_applications: parsed.data.openForApplications,
      ...detailColumns(parsed.data),
    })
    .eq('id', briefId);

  if (error) return { ok: false, message: 'Could not update the brief.' };

  try {
    await replaceTargetCategories(briefId, parsed.data.targetCategoryIds);
  } catch {
    return { ok: false, message: 'Brief updated, but its category targeting failed to save.' };
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: 'Saved.' };
}

/** Curating who's on a brief's shortlist — its own action now, decoupled
 *  from editing the brief's own fields (see briefInputSchema's comment and
 *  the Brief/Actions tab split in BriefForm.tsx/BriefActions.tsx). */
export async function updateShortlist(
  briefId: string,
  brandId: string,
  briefTitle: string,
  creatorIds: string[]
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  try {
    await replaceShortlist(briefId, briefTitle, creatorIds);
  } catch {
    return { ok: false, message: 'Could not save the shortlist.' };
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: 'Shortlist saved.' };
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
        `${original.title} (copy)`,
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
 * Admin deciding on a brief a brand submitted itself (migration 0026),
 * rather than one admin created. Approving does nothing beyond flipping
 * `review_status` — an approved brand-submitted brief behaves exactly like
 * an admin-created one from this point on (shortlist, share, mark open for
 * Opportunities, all unchanged). Declining leaves the row in place, visible
 * to the brand as declined, rather than deleting their submission.
 */
export async function reviewBrandBrief(
  briefId: string,
  brandId: string,
  decision: 'approved' | 'declined'
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();

  const { data: brief } = await admin.from('briefs').select('title').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'Brief not found.' };

  const { error } = await admin.from('briefs').update({ review_status: decision }).eq('id', briefId);
  if (error) return { ok: false, message: 'Could not update this brief.' };

  const { data: brand } = await admin.from('brands').select('name, contact_email').eq('id', brandId).maybeSingle();
  if (brand) {
    const { subject, html } = brandBriefReviewedEmail(brand.name, brief.title, decision);
    await sendEmail(brand.contact_email, subject, html);
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  revalidatePath(ROUTES.admin.briefs);
  return { ok: true, message: decision === 'approved' ? 'Approved — now live for BCN to shortlist.' : 'Declined.' };
}

/**
 * Admin accepting a creator's self-serve application (from the Opportunities
 * tab, migration 0025) — this reuses the exact same `replaceShortlist` path
 * admin's manual shortlist picker already goes through, so everything past
 * this point (brand decision, MOU, shipping, deliverables, payment) is the
 * existing, unmodified journey. The application row itself is just marked
 * `shortlisted` for bookkeeping; it doesn't drive anything downstream.
 */
export async function addApplicantToShortlist(
  applicationId: string,
  briefId: string,
  creatorId: string,
  brandId: string
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const [{ data: brief }, { data: existingRows }] = await Promise.all([
    admin.from('briefs').select('title').eq('id', briefId).single(),
    admin.from('brief_creators').select('creator_id').eq('brief_id', briefId),
  ]);

  const ids = new Set((existingRows ?? []).map((r) => r.creator_id));
  ids.add(creatorId);

  try {
    await replaceShortlist(briefId, brief?.title ?? '', Array.from(ids));
  } catch {
    return { ok: false, message: 'Could not add this applicant to the shortlist.' };
  }

  await admin
    .from('brief_applications')
    .update({ status: 'shortlisted', decided_at: new Date().toISOString() })
    .eq('id', applicationId);

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.admin.approvals);
  return { ok: true, message: 'Added to the shortlist.' };
}

export async function declineApplicant(applicationId: string, briefId: string, brandId: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_applications')
    .update({ status: 'declined', decided_at: new Date().toISOString() })
    .eq('id', applicationId);

  if (error) return { ok: false, message: 'Could not decline this application.' };

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.admin.approvals);
  return { ok: true, message: 'Declined.' };
}

/**
 * The explicit "I'm looking at this now" action a submitted video was
 * missing — before this, `status` went straight to `pending_admin` on
 * submission (migration 0009's trigger) and the 3-stage tracker showed
 * "Admin review" as already current, Approve/Reject already available,
 * with nothing admin ever actually clicked to get there. `status` itself
 * is untouched here on purpose (still `pending_admin` throughout — RLS, the
 * Action Required queue, and every "needs admin attention" query keep
 * working exactly as before); this only stamps the new
 * admin_review_started_at marker so the UI can tell "just submitted" apart
 * from "someone's actually reviewing it."
 */
export async function markDeliverableUnderReview(
  deliverableId: string,
  brandId: string,
  briefId: string
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { data: updated, error } = await admin
    .from('deliverables')
    .update({ admin_review_started_at: new Date().toISOString() })
    .eq('id', deliverableId)
    .eq('type', 'video')
    .eq('status', 'pending_admin')
    .select('id')
    .single();

  if (error || !updated) return { ok: false, message: 'Could not mark this under review.' };

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: 'Marked under review.' };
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
  const trimmedFeedback = decision === 'rejected' ? feedback?.trim() || null : null;

  // `type: 'video'` is filtered at the query, not just checked afterward —
  // a script is admin-authored and shared straight to `approved` by
  // shareScript(), never a review item (see DECISIONS.md). Filtering here
  // means this update can never touch a script row at all, even if some
  // future or malformed request passed one's id in: zero rows match, and
  // the call fails the same way an unknown id would.
  const { data: updated, error } = await admin
    .from('deliverables')
    .update({
      status: decision,
      rejected_by: decision === 'rejected' ? 'admin' : null,
      feedback: trimmedFeedback,
      admin_decided_at: new Date().toISOString(),
    })
    .eq('id', deliverableId)
    .eq('type', 'video')
    .select('creator_id, type')
    .single();

  if (error || !updated) return { ok: false, message: 'Could not save that review.' };

  // Only the video review is worth emailing about — a rejected script is
  // never sent to a creator in the first place (see shareScript's own
  // comment: admin writes the script, there's no creator-facing review
  // step for it), so "revision requested" only ever applies to a video.
  if (updated.type === 'video') {
    const [contact, brief] = await Promise.all([
      getCreatorContact(admin, updated.creator_id),
      admin.from('briefs').select('title').eq('id', briefId).maybeSingle(),
    ]);
    const briefTitle = brief.data?.title ?? 'your campaign';

    if (contact) {
      const { subject, html } =
        decision === 'approved'
          ? videoApprovedEmail(contact.fullName, briefTitle)
          : revisionRequestedEmail(contact.fullName, briefTitle, trimmedFeedback);
      await sendEmail(contact.email, subject, html);
    }
  }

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

    // Only the first share is worth an email — a later edit to the same
    // script (the `existing` branch above) is a correction, not a new
    // "your script is ready" moment.
    const [contact, brief] = await Promise.all([
      getCreatorContact(admin, creatorId),
      admin.from('briefs').select('title').eq('id', briefId).maybeSingle(),
    ]);
    if (contact) {
      const { subject, html } = scriptSharedEmail(contact.fullName, brief.data?.title ?? 'your campaign');
      await sendEmail(contact.email, subject, html);
    }
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.creator.briefs);
  return { ok: true, message: 'Shared.' };
}
