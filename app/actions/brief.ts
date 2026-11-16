'use server';

import { httpUrl } from '@/lib/safeUrl';
import { deadlineProblem } from '@/lib/dates';
import { dealState } from '@/lib/data/dealState';
import { notifyIfReadyToInvoice } from '@/lib/data/creatorMoney';
import { ADMIN_SESSION_ENDED } from '@/lib/auth/messages';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorContact } from '@/lib/data/admin';
import { queueEmail } from '@/lib/email';
import { scriptSharedEmail, revisionRequestedEmail, videoApprovedEmail } from '@/lib/emails/creator';
import { brandBriefReviewedEmail, briefMessageToBrandEmail, briefReturnedEmail } from '@/lib/emails/brief';
import { logBriefEvent } from '@/lib/activity';
import { isMissingSchema, NEEDS_0042 } from '@/lib/data/schemaGuard';
import { setAutoDueDate } from '@/lib/data/autoDue';
import { videoStageLabel } from '@/lib/tracker';
import { ADMIN_EMAILS } from '@/lib/admin/credentials';
import { briefDetailsSchema, briefRequestColumns, briefRequestSchema } from '@/lib/schemas/brief';
import { checkReferenceFile, storeReferenceFile, MAX_REFERENCE_FILES } from '@/lib/briefReferences';
import { isMissingPricingTable } from '@/lib/data/pricing';
import { ROUTES } from '@/lib/routes';
import type { BriefDecision } from '@/lib/types';

export interface BriefActionResult {
  ok: boolean;
  message: string;
}

/** BCN's own price per creator, in whole rupees, the only price creators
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

/** Shortlist is deliberately not part of this, creating/editing a brief's
 *  own fields and curating who's on it are now two separate tabs (Brief vs.
 *  Actions), so they're two separate server actions too (see
 *  addToShortlist below). A brief can exist with nobody shortlisted yet. */
const briefInputSchema = z
  .object({
    title: z.string().trim().min(2, 'Title is required.').max(120),
    message: z.string().trim().max(4000),
    creatorPay: creatorPaySchema,
    // Empty array means open to every category, same convention the RLS
    // policies use (migration 0032).
    targetCategoryIds: z.array(z.string().uuid()).default([]),
  })
  // Creators, max budget, pay per creator and content format are the
  // brand's answers (asked on /brand/briefs/new); admin's form doesn't ask
  // or write them, so saving a brief here never clears what the brand
  // sent. Videos per creator is here too: it's how many video slots each
  // creator has (migration 0050), and BCN may need to change it after
  // accepting the brief. The form starts from the brand's number.
  .merge(briefDetailsSchema.pick({ deliverables: true, deadline: true, requiredPlatform: true, videosNeeded: true }));

export type BriefFormInput = z.infer<typeof briefInputSchema>;

/** `''`/empty-array reads as "not set". Only the columns admin's form
 *  owns; the brand's own answers are left as they are. */
function detailColumns(
  parsed: Pick<BriefFormInput, 'deliverables' | 'deadline' | 'requiredPlatform'> & { videosNeeded?: number | null }
) {
  return {
    deliverables: parsed.deliverables || null,
    deadline: parsed.deadline || null,
    required_platform: parsed.requiredPlatform.length > 0 ? parsed.requiredPlatform : null,
    ...(parsed.videosNeeded !== undefined ? { videos_needed: parsed.videosNeeded } : {}),
  };
}

/**
 * Puts creators on a brief without touching anyone already on it. Only
 * inserts rows that don't exist yet, never delete-and-reinsert, which
 * would wipe every existing creator's journey on the brief (rate,
 * agreement, shipping, completion, payment all live on this row). Emails
 * only the ones newly added. Returns how many were new.
 *
 * Inserted as `decision: 'pending'` (16 Nov 2026): shortlisting is a
 * shortlist, not a place on the brief. A creator joins the brief, and
 * sees it, when they accept an offer (accept_deal, migration 0060): that is
 * what gives the deal its fee and video count. BCN sends the offers from the
 * campaign, where everyone shortlisted is already picked. They aren't
 * emailed here: the offer email is the one that matters.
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
    .insert(newlyAdded.map((creator_id) => ({ brief_id: briefId, creator_id, decision: 'pending' as const })));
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
    await logBriefEvent({ briefId, creatorId, actor, summary: `Shortlisted ${contact.fullName} (an offer is next)` });
  }
  return newlyAdded.length;
}

/** Display names for a set of creators, for timeline entries. */
async function creatorNames(admin: ReturnType<typeof createAdminClient>, ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data } = await admin.from('creators').select('id, full_name').in('id', ids);
  return new Map((data ?? []).map((c) => [c.id, c.full_name]));
}

/** Empty array = open to every category (delete-all, insert nothing):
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
  .object({ brandId: z.string().uuid('Pick the brand this brief is for.'), campaignId: z.string().uuid().optional() })
  .merge(briefRequestSchema);

export type NewBriefInput = z.input<typeof newBriefSchema>;

/**
 * A brief BCN starts for a brand (Briefs → New brief), on the same form a
 * brand fills in (CreateBriefForm), so both carry the same fields. It's the
 * brand's brief from the start and needs no review: approved, and shared
 * with the brand straight away (`shared_at`, the gate the brand's read
 * policy checks for BCN-made briefs, migration 0014). BCN's creator pay is
 * set on the brief's own page, before publishing it to Find work.
 */
export async function createBrief(input: NewBriefInput): Promise<BriefActionResult & { briefId?: string }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

  const parsed = newBriefSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const { brandId, campaignId, ...form } = parsed.data;
  const late = deadlineProblem(form.deadline, 'Deadline');
  if (late) return { ok: false, message: late };
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('briefs')
    .insert({
      brand_id: brandId,
      // Migration 0057: inside the campaign it was added from; left out, the
      // database gives it a campaign of its own.
      ...(campaignId ? { campaign_id: campaignId } : {}),
      created_by: session.email,
      shared_at: new Date().toISOString(),
      ...briefRequestColumns(form),
    })
    .select('id')
    .single();
  if (error || !data) return { ok: false, message: 'Could not create the brief.' };
  await logBriefEvent({ briefId: data.id, actor: session.email, summary: 'Created this brief for the brand' });

  revalidatePath(ROUTES.admin.briefs);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  if (campaignId) revalidatePath(`${ROUTES.admin.campaigns}/${campaignId}`);
  return { ok: true, message: 'Created.', briefId: data.id };
}

/** A reference file (photo or PDF) BCN attaches to a brief, the admin
 *  side of the brand's own upload (app/actions/brand-portal.ts). */
export async function uploadBriefReferenceAsAdmin(formData: FormData): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const briefId = String(formData.get('briefId') ?? '');
  const checked = await checkReferenceFile(formData.get('file'));
  if (!checked.ok) return checked;

  const admin = createAdminClient();
  const { data: brief } = await admin.from('briefs').select('brand_id').eq('id', briefId).maybeSingle();
  if (!brief) return { ok: false, message: 'Brief not found.' };
  const { count } = await admin.from('brief_reference_files').select('id', { count: 'exact', head: true }).eq('brief_id', briefId);
  if ((count ?? 0) >= MAX_REFERENCE_FILES) return { ok: false, message: `Up to ${MAX_REFERENCE_FILES} files per brief.` };

  const path = await storeReferenceFile(admin, briefId, checked.file, checked.ext);
  if (!path) return { ok: false, message: `Could not upload ${checked.file.name}. Try again.` };
  const { error } = await admin.from('brief_reference_files').insert({
    brief_id: briefId,
    path,
    name: checked.file.name.slice(0, 200),
    size: checked.file.size,
    content_type: checked.file.type,
  });
  if (error) return { ok: false, message: `Could not save ${checked.file.name}.` };

  revalidatePath(`${ROUTES.admin.brands}/${brief.brand_id}/briefs/${briefId}`);
  return { ok: true, message: 'Attached.' };
}

/**
 * Sends a brand's request back to them before accepting it, with BCN's
 * questions (migration 0049): it goes back to the brand's drafts with the
 * note on it, the note also goes on the brief's thread so they can reply,
 * and the brand is emailed. Admin still sees it under Requests as "With
 * the brand"; when the brand sends it again it's a new request.
 */
export async function returnBriefToBrand(briefId: string, brandId: string, note: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const text = note.trim();
  if (text.length < 5) return { ok: false, message: 'Write what the brand needs to clear up.' };
  if (text.length > 2000) return { ok: false, message: 'Keep the note under 2,000 characters.' };

  const admin = createAdminClient();
  const { data: updated, error } = await admin
    .from('briefs')
    .update({ review_status: 'draft', returned_at: new Date().toISOString(), return_note: text })
    .eq('id', briefId)
    .eq('origin', 'brand')
    .eq('review_status', 'pending')
    .select('title')
    .maybeSingle();
  if (isMissingSchema(error)) return { ok: false, message: 'This needs migration 0049. Apply it in the Supabase SQL Editor first.' };
  if (error || !updated) return { ok: false, message: 'Only a request still waiting for review can be sent back.' };

  const { error: messageError } = await admin
    .from('brief_messages')
    .insert({ brief_id: briefId, author: 'bcn', author_email: session.email, body: text });
  if (messageError && !isMissingSchema(messageError)) console.error('[brief] could not save the send-back note:', messageError.message);

  const { data: brand } = await admin.from('brands').select('name, contact_email').eq('id', brandId).maybeSingle();
  if (brand?.contact_email) {
    const { subject, html } = briefReturnedEmail(brand.name, updated.title, text);
    queueEmail(brand.contact_email, subject, html, { context: { briefId, brandId } });
  }
  await logBriefEvent({ briefId, actor: session.email, summary: `Sent the request back to the brand: "${text}"` });

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.admin.briefs);
  revalidatePath(ROUTES.brand.dashboard);
  revalidatePath(ROUTES.brand.home);
  return { ok: true, message: 'Sent back. The brand sees your note on their draft.' };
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
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

  const parsed = briefInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  if (intent === 'publish' && parsed.data.creatorPay === null) {
    return { ok: false, message: 'Set the creator pay before publishing. It is the price creators see.' };
  }

  const admin = createAdminClient();
  const { data: current } = await admin
    .from('briefs')
    .select('title, origin, review_status, deadline')
    .eq('id', briefId)
    .maybeSingle();
  if (!current) return { ok: false, message: 'Brief not found.' };
  const late = deadlineProblem(parsed.data.deadline, 'Deadline', current.deadline);
  if (late) return { ok: false, message: late };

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
      // Accepting a brand's request also shares it back with them: the
      // brand's read of its creators and their work needs `shared_at`
      // (migration 0014), which a brand's own brief starts without.
      ...(approving ? { review_status: 'approved' as const, shared_at: new Date().toISOString() } : {}),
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
      queueEmail(brand.contact_email, subject, html, { context: { briefId, brandId } });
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
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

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
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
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
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

  // Removing the row deletes their deal, offers, agreement and videos with it. Not once there is work or an offer out.
  const { data: deal } = await createAdminClient().from('brief_creator_tracking').select('offer_state').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle();
  if (deal?.offer_state === 'accepted') return { ok: false, message: 'This creator has agreed to work on the brief, so they can’t be removed. Pause or complete the campaign instead.' };
  if (deal?.offer_state === 'offered' || deal?.offer_state === 'countered') return { ok: false, message: 'They have an offer out. Withdraw it first (Campaign, Briefs, Offer), then remove them.' };
  const { count: videos } = await createAdminClient().from('deliverables').select('id', { count: 'exact', head: true }).eq('brief_id', briefId).eq('creator_id', creatorId);
  if (videos) return { ok: false, message: 'They have already sent work on this brief, so they can’t be removed.' };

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
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

  const admin = createAdminClient();
  // Deleting a brief deletes everything under it. Not once a creator has agreed, an offer is out, or any work has been sent.
  const [{ count: engaged }, { count: work }] = await Promise.all([
    admin.from('brief_creator_tracking').select('creator_id', { count: 'exact', head: true }).eq('brief_id', briefId).in('offer_state', ['offered', 'countered', 'accepted']),
    admin.from('deliverables').select('id', { count: 'exact', head: true }).eq('brief_id', briefId),
  ]);
  if (engaged || work) return { ok: false, message: 'Creators have an offer, agreed work or sent videos on this brief, so it can’t be deleted. If nothing is agreed, cancel the campaign instead.' };
  const { error } = await admin.from('briefs').delete().eq('id', briefId);
  if (error) return { ok: false, message: 'Could not delete this brief.' };

  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  return { ok: true, message: 'Deleted.' };
}

/** Admin can override a brand's own accept/reject call, the service-role
 *  client bypasses the trigger that otherwise blocks anyone but the owning
 *  brand or an admin session from touching a decision. */
export async function adminSetDecision(
  briefId: string,
  creatorId: string,
  decision: BriefDecision,
  brandId: string
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

  // A creator is on a brief because they accepted an offer (a fee and a number of videos).
  // Marking them accepted here would skip that, and turning an agreed creator down would leave their deal agreed.
  const state = await dealState(briefId, creatorId);
  if (decision === 'accepted' && !state.agreed) {
    return { ok: false, message: 'A creator joins a brief when they accept an offer. Send one from the campaign: Briefs, Add creators.' };
  }
  if (decision !== 'accepted' && state.agreed) {
    return { ok: false, message: 'This creator has agreed to work on the brief. Pause or complete the campaign instead of turning them down.' };
  }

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
 * Admin accepting a creator's self-serve application (from the Opportunities
 * tab, migration 0025), this reuses the exact same `addCreatorsToBrief` path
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
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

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
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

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
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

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
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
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
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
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
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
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
    queueEmail(brand.contact_email, subject, html, { context: { briefId, brandId } });
  }
  await logBriefEvent({ briefId, actor: session.email, summary: 'Messaged the brand' });

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  return { ok: true, message: 'Sent. The brand has been emailed.' };
}


/**
 * BCN's review of a submitted video. BCN's approval is final (16 Nov 2026):
 * approving makes the video approved and emails the creator, and it counts
 * toward the creator's invoice straight away. The brand sees the video as
 * soon as it's submitted and can comment on it, but doesn't approve it.
 * Asking for a reshoot, whether BCN's own call or passing on the brand's
 * comment, sends it back to the creator. Runs on the service role, so this
 * sets every field itself. A video left `pending_brand` by the old flow can
 * be approved here too.
 */
export async function adminReviewDeliverable(
  deliverableId: string,
  decision: 'approved' | 'rejected',
  feedback: string | undefined,
  brandId: string,
  briefId: string
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

  const admin = createAdminClient();
  const trimmedFeedback = decision === 'rejected' ? feedback?.trim() || null : null;

  // `type: 'video'` is filtered at the query: a script is never a review
  // item, so this can never touch one even if its id were passed in.
  const { data: updated, error } = await admin
    .from('deliverables')
    .update({
      status: decision === 'approved' ? 'approved' : 'rejected',
      rejected_by: decision === 'rejected' ? 'admin' : null,
      feedback: trimmedFeedback,
      admin_decided_at: new Date().toISOString(),
    })
    .eq('id', deliverableId)
    .eq('type', 'video')
    .select('*')
    .single();
  if (error || !updated) return { ok: false, message: 'Could not save that review.' };

  const [contact, brief] = await Promise.all([
    getCreatorContact(admin, updated.creator_id),
    admin.from('briefs').select('title, videos_needed').eq('id', briefId).maybeSingle(),
  ]);
  const briefTitle = brief.data?.title ?? 'your campaign';
  const slot = updated.slot ?? 1;
  // "Video 2" when the creator owes more than one (migration 0050).
  const label = videoStageLabel(slot, brief.data?.videos_needed ?? 1);
  const which = label === 'Video' ? 'video' : label;
  const name = contact?.fullName ?? 'the creator';

  if (decision === 'approved') {
    // A request the old flow left waiting in the brand's Approvals is closed: BCN's approval is final.
    await admin
      .from('brief_approvals')
      .update({ status: 'approved', brand_note: 'Approved by BCN.', responded_at: new Date().toISOString() })
      .eq('brief_id', briefId)
      .eq('creator_id', updated.creator_id)
      .in('stage_label', label === 'Video 1' ? ['Video 1', 'Video'] : [label])
      .eq('status', 'pending');
    if (contact?.email) {
      const { subject, html } = videoApprovedEmail(contact.fullName, briefTitle);
      queueEmail(contact.email, subject, html, { context: { briefId, creatorId: updated.creator_id } });
    }
    await logBriefEvent({
      briefId,
      creatorId: updated.creator_id,
      actor: session.email,
      summary: `Approved ${name}'s ${which}`,
    });
    await notifyIfReadyToInvoice(briefId, updated.creator_id);
  } else {
    if (contact?.email) {
      const { subject, html } = revisionRequestedEmail(contact.fullName, briefTitle);
      queueEmail(contact.email, subject, html, { context: { briefId, creatorId: updated.creator_id } });
    }
    await logBriefEvent({
      briefId,
      creatorId: updated.creator_id,
      actor: session.email,
      summary: `Asked ${name} for changes on their ${which}${trimmedFeedback ? `: "${trimmedFeedback}"` : ''}`,
    });
  }

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.brand.approvals);
  revalidatePath(ROUTES.brand.home);
  revalidatePath(ROUTES.brand.dashboard);
  revalidatePath(ROUTES.creator.briefs);
  return {
    ok: true,
    message: decision === 'approved' ? 'Approved. The creator is emailed.' : 'Sent back to the creator.',
  };
}

/** The script is a link (Google Doc, Notion, Drive), never pasted text: the screen says so, so the action holds to it. */
const scriptContentSchema = httpUrl('Paste a full link to the script, starting with https://').refine((v) => v.length <= 1000, 'That link is too long.');

/**
 * Admin writing (or updating) the script for one creator on one brief:
 * the creator never authors this, only reads it (see migration 0016 and the
 * 2026-09-14 correction in DECISIONS.md). Shared straight to `approved`:
 * there's no review step for a script, sharing it IS the action. Upserts on
 * (brief_id, creator_id, type) since that's still a unique constraint.
 */
export async function shareScript(
  briefId: string,
  creatorId: string,
  content: string,
  brandId: string,
  /** Which video it's for (migration 0050). Video 1's script covers every
   *  video that has none of its own. */
  slot = 1
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  if (!Number.isInteger(slot) || slot < 1 || slot > 20) return { ok: false, message: 'Pick which video it is for.' };

  const parsed = scriptContentSchema.safeParse(content);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const result = await shareScriptFor(briefId, creatorId, parsed.data, session.email, slot);
  if (!result.ok) return result;

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.creator.briefs);
  return { ok: true, message: 'Shared.' };
}

/** One script for several creators on a brief, usually everyone on it:
 *  the same link shared to each, each emailed on first share. */
export async function shareScriptToMany(
  briefId: string,
  creatorIds: string[],
  content: string,
  brandId: string
): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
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
  actor: string,
  slot = 1
): Promise<BriefActionResult> {
  const admin = createAdminClient();
  // Every script they have, matched to the slot here rather than in the
  // query, so this works before migration 0050 adds `slot` (all slot 1).
  const { data: scripts, error: fetchError } = await admin
    .from('deliverables')
    .select('*')
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .eq('type', 'script');
  if (fetchError) return { ok: false, message: 'Could not check the existing script.' };
  const existing = (scripts ?? []).find((d) => (d.slot ?? 1) === slot) ?? null;
  const firstScript = (scripts ?? []).length === 0;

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
      ...(slot > 1 ? { slot } : {}),
    });
    if (isMissingSchema(error)) return { ok: false, message: 'A script per video needs migration 0050. Apply it in the Supabase SQL Editor first.' };
    if (error) return { ok: false, message: 'Could not share the script.' };
  }

  // Only their first script is worth an email; an edit, or a script for
  // another of their videos, isn't a new "your script is ready" moment.
  if (firstScript) {
    const [contact, brief] = await Promise.all([
      getCreatorContact(admin, creatorId),
      admin.from('briefs').select('title').eq('id', briefId).maybeSingle(),
    ]);
    if (contact?.email) {
      const { subject, html } = scriptSharedEmail(contact.fullName, brief.data?.title ?? 'your campaign');
      queueEmail(contact.email, subject, html, { context: { briefId, creatorId } });
    }

    // No product to wait for: the clock starts with the script, unless BCN
    // already set a due date (lib/data/autoDue.ts).
    const { data: needs } = await admin.from('briefs').select('product_needed').eq('id', briefId).maybeSingle();
    if (needs && !needs.product_needed) await setAutoDueDate(admin, briefId, creatorId, { onlyIfEmpty: true });
  }

  const names = await creatorNames(admin, [creatorId]);
  await logBriefEvent({
    briefId,
    creatorId,
    actor,
    summary: `${existing ? 'Updated' : 'Shared'} the script${slot > 1 ? ` for Video ${slot}` : ''} for ${names.get(creatorId) ?? 'a creator'}`,
  });
  return { ok: true, message: 'Shared.' };
}
