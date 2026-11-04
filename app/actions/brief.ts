'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorContact } from '@/lib/data/admin';
import { sendEmail } from '@/lib/email';
import { shortlistedEmail, scriptSharedEmail, revisionRequestedEmail, videoApprovedEmail } from '@/lib/emails/creator';
import { brandBriefReviewedEmail, briefMessageToBrandEmail } from '@/lib/emails/brief';
import { logBriefEvent } from '@/lib/activity';
import { isMissingSchema, NEEDS_0042 } from '@/lib/data/schemaGuard';
import { ADMIN_EMAILS } from '@/lib/admin/credentials';
import { briefDetailsSchema } from '@/lib/schemas/brief';
import { isMissingPricingTable } from '@/lib/data/pricing';
import { ROUTES } from '@/lib/routes';
import type { BriefDecision } from '@/lib/types';

export interface BriefActionResult {
  ok: boolean;
  message: string;
}

/** BCN's own price per creator, in whole rupees — the only price creators
 *  see. Not the brand's price (`estimated_pay`/`max_budget`), which stays as
 *  the brand sent it. Lives in `brief_pricing` (migration 0041). */
const creatorPaySchema = z
  .number({ error: 'Creator pay: use numbers only, e.g. 8,000.' })
  .int('Creator pay: use whole rupees.')
  .min(0, 'Creator pay: use numbers only, e.g. 8,000.')
  .max(10_000_000, 'Creator pay: check the amount.')
  .nullable()
  .default(null);

/** Writes BCN's creator pay, or clears it when null. */
async function saveCreatorPay(briefId: string, creatorPay: number | null): Promise<string | null> {
  const admin = createAdminClient();
  const { error } =
    creatorPay === null
      ? await admin.from('brief_pricing').delete().eq('brief_id', briefId)
      : await admin
          .from('brief_pricing')
          .upsert({ brief_id: briefId, creator_pay: creatorPay, updated_at: new Date().toISOString() });
  if (isMissingPricingTable(error)) {
    return creatorPay === null ? null : 'Creator pay needs migration 0041. Apply it in the Supabase SQL Editor first.';
  }
  return error ? 'Could not save the creator pay.' : null;
}

/** Shortlist is deliberately not part of this — creating/editing a brief's
 *  own fields and curating who's on it are now two separate tabs (Brief vs.
 *  Actions), so they're two separate server actions too (see
 *  addToShortlist below). A brief can exist with nobody shortlisted yet. */
const briefInputSchema = z
  .object({
    title: z.string().trim().min(2, 'Title is required.').max(120),
    message: z.string().trim().max(4000),
    creatorPay: creatorPaySchema,
    // Empty array means open to every category — same convention the RLS
    // policies use (migration 0032).
    targetCategoryIds: z.array(z.string().uuid()).default([]),
  })
  // Creators, videos, max budget, pay per creator and content format are
  // the brand's answers (asked on /brand/briefs/new) — admin's form doesn't
  // ask or write them, so saving a brief here never clears what the brand
  // sent.
  .merge(briefDetailsSchema.pick({ deliverables: true, deadline: true, requiredPlatform: true }));

export type BriefFormInput = z.infer<typeof briefInputSchema>;

/** `''`/empty-array reads as "not set". Only the columns admin's form
 *  owns; the brand's own answers are left as they are. */
function detailColumns(parsed: Pick<BriefFormInput, 'deliverables' | 'deadline' | 'requiredPlatform'>) {
  return {
    deliverables: parsed.deliverables || null,
    deadline: parsed.deadline || null,
    required_platform: parsed.requiredPlatform.length > 0 ? parsed.requiredPlatform : null,
  };
}

/**
 * Puts creators on a brief without touching anyone already on it. Only
 * inserts rows that don't exist yet — never delete-and-reinsert, which
 * would wipe every existing creator's journey on the brief (rate,
 * agreement, shipping, completion, payment all live on this row). Emails
 * only the ones newly added. Returns how many were new.
 *
 * Inserted as `decision: 'accepted'`: brands no longer have their own
 * approve/reject step, so BCN shortlisting someone is the whole approval.
 * `decision` stays a per-row admin override after this (adminSetDecision).
 */
async function addCreatorsToBrief(
  briefId: string,
  briefTitle: string,
  creatorIds: string[],
  actor: string
): Promise<number> {
  const admin = createAdminClient();

  const { data: existingRows, error: readError } = await admin
    .from('brief_creators')
    .select('creator_id')
    .eq('brief_id', briefId);
  if (readError) throw readError;
  const existingIds = new Set(existingRows.map((r) => r.creator_id));
  const newlyAdded = Array.from(new Set(creatorIds)).filter((id) => !existingIds.has(id));
  if (newlyAdded.length === 0) return 0;

  const { error: insertError } = await admin
    .from('brief_creators')
    .insert(newlyAdded.map((creator_id) => ({ brief_id: briefId, creator_id, decision: 'accepted' as const })));
  if (insertError) throw insertError;

  // Anyone who had applied to this brief through Find work is now on it.
  await admin
    .from('brief_applications')
    .update({ status: 'shortlisted', decided_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .in('creator_id', newlyAdded)
    .eq('status', 'pending');

  // Each new creator's video is due on the brief's deadline until BCN
  // changes it (migration 0042; skipped before it's applied).
  const { data: brief } = await admin.from('briefs').select('deadline').eq('id', briefId).maybeSingle();
  if (brief?.deadline) {
    const { error: dueError } = await admin
      .from('brief_creators')
      .update({ video_due_date: brief.deadline })
      .eq('brief_id', briefId)
      .in('creator_id', newlyAdded);
    if (dueError && !isMissingSchema(dueError)) console.error('[brief] could not set video due dates:', dueError.message);
  }

  for (const creatorId of newlyAdded) {
    const contact = await getCreatorContact(admin, creatorId);
    if (!contact) continue;
    if (contact.email) {
      const { subject, html } = shortlistedEmail(contact.fullName, briefTitle);
      await sendEmail(contact.email, subject, html, { context: { briefId, creatorId } });
    }
    await logBriefEvent({ briefId, creatorId, actor, summary: `Added ${contact.fullName} to the shortlist` });
  }
  return newlyAdded.length;
}

/** Display names for a set of creators, for timeline entries. */
async function creatorNames(admin: ReturnType<typeof createAdminClient>, ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data } = await admin.from('creators').select('id, full_name').in('id', ids);
  return new Map((data ?? []).map((c) => [c.id, c.full_name]));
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

const newBriefSchema = z
  .object({
    brandId: z.string().uuid('Pick the brand this brief is for.'),
    title: z.string().trim().min(2, 'Title is required.').max(120),
    message: z.string().trim().max(4000),
    creatorPay: creatorPaySchema,
  })
  .merge(briefDetailsSchema.pick({ deliverables: true, deadline: true, requiredPlatform: true }));

export type NewBriefInput = z.infer<typeof newBriefSchema>;

/** A brief BCN writes for a brand (Briefs → New brief), as opposed to one
 *  the brand sends itself. It is the brand's brief from the start, so it is
 *  shared with the brand straight away (`shared_at`, the gate the brand's
 *  read policy checks for BCN-made briefs, migration 0014). It reaches
 *  creators the same way a brand's brief does: "Publish to Find work" on
 *  the brief once it is ready. */
export async function createBrief(input: NewBriefInput): Promise<BriefActionResult & { briefId?: string }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = newBriefSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const { brandId, title, message, creatorPay, ...details } = parsed.data;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('briefs')
    .insert({
      brand_id: brandId,
      title,
      message,
      created_by: session.email,
      shared_at: new Date().toISOString(),
      ...detailColumns(details),
    })
    .select('id')
    .single();
  if (error || !data) return { ok: false, message: 'Could not create the brief.' };

  const payError = await saveCreatorPay(data.id, creatorPay);
  if (payError) return { ok: false, message: `Brief created, but: ${payError}`, briefId: data.id };
  await logBriefEvent({ briefId: data.id, actor: session.email, summary: 'Created this brief for the brand' });

  revalidatePath(ROUTES.admin.briefs);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  return { ok: true, message: 'Created.', briefId: data.id };
}

export type BriefSaveIntent = 'save' | 'accept' | 'publish' | 'close';

const SAVE_MESSAGE: Record<BriefSaveIntent, string> = {
  save: 'Saved.',
  accept: 'Accepted. Publish it to Find work when it is ready.',
  publish: 'Published. Creators can see it in Find work now.',
  close: 'Closed. Creators can no longer apply.',
};

/**
 * Saves BCN's edits to a brief, and with `intent` moves it along at the
 * same time, so one click both keeps the edits and does the step:
 *
 * - `accept`: a brand's request is approved, but not published.
 * - `publish`: approved if it was still a request, and opened in Find work
 *   (`open_for_applications`). Needs a creator pay, the only price
 *   creators see.
 * - `close`: taken out of Find work; creators already on it carry on.
 *
 * A request that gets approved here emails the brand, same as before.
 */
export async function updateBrief(
  briefId: string,
  brandId: string,
  input: BriefFormInput,
  intent: BriefSaveIntent = 'save'
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const parsed = briefInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  if (intent === 'publish' && parsed.data.creatorPay === null) {
    return { ok: false, message: 'Set the creator pay before publishing. It is the price creators see.' };
  }

  const admin = createAdminClient();
  const { data: current } = await admin
    .from('briefs')
    .select('title, origin, review_status')
    .eq('id', briefId)
    .maybeSingle();
  if (!current) return { ok: false, message: 'Brief not found.' };

  const approving =
    (intent === 'accept' || intent === 'publish') && current.origin === 'brand' && current.review_status === 'pending';
  if (intent === 'publish' && current.origin === 'brand' && current.review_status === 'declined') {
    return { ok: false, message: 'This request was declined, so it cannot be published.' };
  }

  // Price first: a brief must never open in Find work without one.
  const payError = await saveCreatorPay(briefId, parsed.data.creatorPay);
  if (payError) return { ok: false, message: payError };

  const { error } = await admin
    .from('briefs')
    .update({
      title: parsed.data.title,
      message: parsed.data.message,
      ...detailColumns(parsed.data),
      ...(approving ? { review_status: 'approved' as const } : {}),
      ...(intent === 'publish' ? { open_for_applications: true } : {}),
      ...(intent === 'close' ? { open_for_applications: false } : {}),
    })
    .eq('id', briefId);
  if (error) return { ok: false, message: 'Could not update the brief.' };

  try {
    await replaceTargetCategories(briefId, parsed.data.targetCategoryIds);
  } catch {
    return { ok: false, message: 'Brief updated, but who can see it failed to save.' };
  }

  if (approving) {
    const { data: brand } = await admin.from('brands').select('name, contact_email').eq('id', brandId).maybeSingle();
    // Brands imported without an email have no one to send to.
    if (brand?.contact_email) {
      const { subject, html } = brandBriefReviewedEmail(brand.name, parsed.data.title, 'approved');
      await sendEmail(brand.contact_email, subject, html, { context: { briefId, brandId } });
    }
  }

  const EVENT: Record<BriefSaveIntent, string> = {
    save: 'Edited the brief',
    accept: 'Accepted the request',
    publish: approving ? 'Accepted the request and published it to Find work' : 'Published it to Find work',
    close: 'Closed applications',
  };
  const pay = parsed.data.creatorPay;
  await logBriefEvent({
    briefId,
    actor: session.email,
    summary: `${EVENT[intent]}${pay !== null && intent !== 'save' ? ` (creator pay ₹${pay.toLocaleString('en-IN')})` : ''}`,
  });

  revalidatePath(ROUTES.admin.briefs);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.creator.opportunities);
  return { ok: true, message: SAVE_MESSAGE[intent] };
}

/** BCN adding one creator to a brief by name (the Actions tab's search).
 *  Takes effect at once: the creator is emailed and their journey starts. */
export async function addToShortlist(briefId: string, brandId: string, creatorId: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const [{ data: brief }, { data: creator }] = await Promise.all([
    admin.from('briefs').select('title').eq('id', briefId).maybeSingle(),
    admin.from('creators').select('full_name, status').eq('id', creatorId).maybeSingle(),
  ]);
  if (!brief) return { ok: false, message: 'Brief not found.' };
  if (!creator || creator.status !== 'approved') return { ok: false, message: 'Only approved creators can be added.' };

  let added: number;
  try {
    added = await addCreatorsToBrief(briefId, brief.title, [creatorId], session.email);
  } catch {
    return { ok: false, message: `Could not add ${creator.full_name}.` };
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.admin.briefs);
  return added === 0
    ? { ok: true, message: `${creator.full_name} is already on this brief.` }
    : { ok: true, message: `Added ${creator.full_name}. They have been emailed.` };
}

/** Several creators onto a brief with one confirmation (the shortlist's
 *  multi-select and the applicants' "Add selected"). Each is still emailed
 *  on their own; anyone already on the brief is skipped. */
export async function addManyToShortlist(
  briefId: string,
  brandId: string,
  creatorIds: string[]
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };
  if (creatorIds.length === 0) return { ok: false, message: 'Pick at least one creator.' };

  const admin = createAdminClient();
  const [{ data: brief }, { data: approved }] = await Promise.all([
    admin.from('briefs').select('title').eq('id', briefId).maybeSingle(),
    admin.from('creators').select('id').in('id', creatorIds).eq('status', 'approved'),
  ]);
  if (!brief) return { ok: false, message: 'Brief not found.' };

  let added: number;
  try {
    added = await addCreatorsToBrief(
      briefId,
      brief.title,
      (approved ?? []).map((c) => c.id),
      session.email
    );
  } catch {
    return { ok: false, message: 'Could not add these creators.' };
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.admin.briefs);
  return { ok: true, message: `Added ${added} creator${added === 1 ? '' : 's'}. Each has been emailed.` };
}

/** Takes one creator off a brief. Their journey on it (rate, agreement,
 *  shipping, payment) goes with the row, so the UI confirms first when
 *  there is any. Nobody else on the brief is touched. */
export async function removeFromShortlist(
  briefId: string,
  brandId: string,
  creatorId: string
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const names = await creatorNames(admin, [creatorId]);
  const { error } = await admin.from('brief_creators').delete().eq('brief_id', briefId).eq('creator_id', creatorId);
  if (error) return { ok: false, message: 'Could not remove this creator.' };
  await logBriefEvent({ briefId, creatorId, actor: session.email, summary: `Removed ${names.get(creatorId) ?? 'a creator'} from the brief` });

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.admin.briefs);
  return { ok: true, message: 'Removed from the brief.' };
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
  const names = await creatorNames(admin, [creatorId]);
  await logBriefEvent({ briefId, creatorId, actor: session.email, summary: `Marked ${names.get(creatorId) ?? 'a creator'} as ${decision}` });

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
  decision: 'approved' | 'declined',
  reason?: string
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const why = reason?.trim().slice(0, 4000) || null;

  const { data: brief } = await admin.from('briefs').select('title').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'Brief not found.' };

  // A declined request also comes out of Find work, if it was ever in it.
  const { error } = await admin
    .from('briefs')
    .update({ review_status: decision, ...(decision === 'declined' ? { open_for_applications: false } : {}) })
    .eq('id', briefId);
  if (error) return { ok: false, message: 'Could not update this brief.' };

  const { data: brand } = await admin.from('brands').select('name, contact_email').eq('id', brandId).maybeSingle();
  if (brand?.contact_email) {
    const { subject, html } = brandBriefReviewedEmail(brand.name, brief.title, decision, why);
    await sendEmail(brand.contact_email, subject, html, { context: { briefId, brandId } });
  }

  // The reason also goes on the brief's thread, so the brand can reply to it.
  if (why) {
    const { error: messageError } = await admin
      .from('brief_messages')
      .insert({ brief_id: briefId, author: 'bcn', author_email: session.email, body: why });
    if (messageError && !isMissingSchema(messageError)) console.error('[brief] could not save decline reason:', messageError.message);
  }
  await logBriefEvent({
    briefId,
    actor: session.email,
    summary: decision === 'approved' ? 'Accepted the request' : `Declined the request${why ? `: "${why}"` : ''}`,
  });

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  revalidatePath(ROUTES.admin.briefs);
  return {
    ok: true,
    message: decision === 'approved' ? SAVE_MESSAGE.accept : 'Declined. The brand has been told by email.',
  };
}

/**
 * Admin accepting a creator's self-serve application (from the Opportunities
 * tab, migration 0025) — this reuses the exact same `addCreatorsToBrief` path
 * admin's add-by-name search goes through, so everything past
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
  const { data: brief } = await admin.from('briefs').select('title').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'Brief not found.' };

  try {
    await addCreatorsToBrief(briefId, brief.title, [creatorId], session.email);
  } catch {
    return { ok: false, message: 'Could not add this applicant to the shortlist.' };
  }

  // Marked here too, in case they were already on the brief before applying.
  await admin
    .from('brief_applications')
    .update({ status: 'shortlisted', decided_at: new Date().toISOString() })
    .eq('id', applicationId);

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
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

  const { data: app } = await admin.from('brief_applications').select('creator_id').eq('id', applicationId).maybeSingle();
  if (app) {
    const names = await creatorNames(admin, [app.creator_id]);
    await logBriefEvent({
      briefId,
      creatorId: app.creator_id,
      actor: session.email,
      summary: `Declined ${names.get(app.creator_id) ?? 'a creator'}'s application`,
    });
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: 'Declined.' };
}

/** When a brief has the creators it needs: take it out of Find work and
 *  decline everyone still waiting, in one step. Declined applicants see
 *  "Declined" in Find work; nobody is emailed. */
export async function closeAndDeclineRest(briefId: string, brandId: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };

  const admin = createAdminClient();
  const { error: closeError } = await admin.from('briefs').update({ open_for_applications: false }).eq('id', briefId);
  if (closeError) return { ok: false, message: 'Could not close applications.' };

  const { data: declined, error } = await admin
    .from('brief_applications')
    .update({ status: 'declined', decided_at: new Date().toISOString() })
    .eq('brief_id', briefId)
    .eq('status', 'pending')
    .select('id');
  if (error) return { ok: false, message: 'Closed, but the waiting applications could not be declined.' };

  const n = declined?.length ?? 0;
  await logBriefEvent({
    briefId,
    actor: session.email,
    summary: `Closed applications and declined ${n} waiting applicant${n === 1 ? '' : 's'}`,
  });

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.admin.briefs);
  revalidatePath(ROUTES.creator.opportunities);
  return { ok: true, message: `Closed. ${n} waiting applicant${n === 1 ? ' was' : 's were'} declined.` };
}

/** Which admin runs this brief (migration 0042). Empty clears it. */
export async function setBriefOwner(briefId: string, brandId: string, ownerEmail: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };
  const owner = ownerEmail.trim().toLowerCase();
  if (owner && !ADMIN_EMAILS.includes(owner)) return { ok: false, message: 'Pick one of the BCN admins.' };

  const { error } = await createAdminClient().from('briefs').update({ owner_email: owner || null }).eq('id', briefId);
  if (isMissingSchema(error)) return { ok: false, message: NEEDS_0042 };
  if (error) return { ok: false, message: 'Could not set the owner.' };

  await logBriefEvent({ briefId, actor: session.email, summary: owner ? `Made ${owner} the owner` : 'Cleared the owner' });
  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.admin.briefs);
  return { ok: true, message: owner ? 'Owner set.' : 'Owner cleared.' };
}

/** An internal note on the brief's timeline. Only admins see it. */
export async function addBriefNote(briefId: string, brandId: string, note: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };
  const text = note.trim();
  if (!text) return { ok: false, message: 'Write a note first.' };

  const { error } = await createAdminClient()
    .from('brief_events')
    .insert({ brief_id: briefId, kind: 'note', actor: session.email, summary: text.slice(0, 4000) });
  if (isMissingSchema(error)) return { ok: false, message: NEEDS_0042 };
  if (error) return { ok: false, message: 'Could not save the note.' };

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: 'Note added.' };
}

/** BCN writing to the brand on the brief's thread. The brand is emailed
 *  and replies from the brief in their portal. */
export async function sendBriefMessage(briefId: string, brandId: string, body: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };
  const text = body.trim();
  if (!text) return { ok: false, message: 'Write a message first.' };
  if (text.length > 4000) return { ok: false, message: 'Keep it under 4,000 characters.' };

  const admin = createAdminClient();
  const { error } = await admin
    .from('brief_messages')
    .insert({ brief_id: briefId, author: 'bcn', author_email: session.email, body: text });
  if (isMissingSchema(error)) return { ok: false, message: NEEDS_0042 };
  if (error) return { ok: false, message: 'Could not send the message.' };

  const [{ data: brief }, { data: brand }] = await Promise.all([
    admin.from('briefs').select('title').eq('id', briefId).maybeSingle(),
    admin.from('brands').select('name, contact_email').eq('id', brandId).maybeSingle(),
  ]);
  if (brief && brand?.contact_email) {
    const { subject, html } = briefMessageToBrandEmail(brand.name, brief.title, text);
    await sendEmail(brand.contact_email, subject, html, { context: { briefId, brandId } });
  }
  await logBriefEvent({ briefId, actor: session.email, summary: 'Messaged the brand' });

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: 'Sent. The brand has been emailed.' };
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
      if (contact.email) {
        const { subject, html } =
          decision === 'approved'
            ? videoApprovedEmail(contact.fullName, briefTitle)
            : revisionRequestedEmail(contact.fullName, briefTitle, trimmedFeedback);
        await sendEmail(contact.email, subject, html, { context: { briefId, creatorId: updated.creator_id } });
      }
      await logBriefEvent({
        briefId,
        creatorId: updated.creator_id,
        actor: session.email,
        summary:
          decision === 'approved'
            ? `Approved ${contact.fullName}'s video`
            : `Asked ${contact.fullName} for changes on their video${trimmedFeedback ? `: "${trimmedFeedback}"` : ''}`,
      });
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

  const result = await shareScriptFor(briefId, creatorId, parsed.data, session.email);
  if (!result.ok) return result;

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.creator.briefs);
  return { ok: true, message: 'Shared.' };
}

/** One script for several creators on a brief, usually everyone on it —
 *  the same link shared to each, each emailed on first share. */
export async function shareScriptToMany(
  briefId: string,
  creatorIds: string[],
  content: string,
  brandId: string
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: 'Not permitted.' };
  if (creatorIds.length === 0) return { ok: false, message: 'Pick at least one creator.' };

  const parsed = scriptContentSchema.safeParse(content);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  let failed = 0;
  for (const creatorId of creatorIds) {
    const result = await shareScriptFor(briefId, creatorId, parsed.data, session.email);
    if (!result.ok) failed++;
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.creator.briefs);
  const done = creatorIds.length - failed;
  return failed === 0
    ? { ok: true, message: `Script shared with ${done} creator${done === 1 ? '' : 's'}.` }
    : { ok: false, message: `Shared with ${done}, but ${failed} failed. Try those again.` };
}

async function shareScriptFor(
  briefId: string,
  creatorId: string,
  content: string,
  actor: string
): Promise<BriefActionResult> {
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
      .update({ content: content, admin_decided_at: new Date().toISOString() })
      .eq('id', existing.id);
    if (error) return { ok: false, message: 'Could not update the script.' };
  } else {
    const { error } = await admin.from('deliverables').insert({
      brief_id: briefId,
      creator_id: creatorId,
      type: 'script',
      content: content,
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
    if (contact?.email) {
      const { subject, html } = scriptSharedEmail(contact.fullName, brief.data?.title ?? 'your campaign');
      await sendEmail(contact.email, subject, html, { context: { briefId, creatorId } });
    }
  }

  const names = await creatorNames(admin, [creatorId]);
  await logBriefEvent({
    briefId,
    creatorId,
    actor,
    summary: `${existing ? 'Updated' : 'Shared'} the script for ${names.get(creatorId) ?? 'a creator'}`,
  });
  return { ok: true, message: 'Shared.' };
}
