'use server';

import { failed } from '@/lib/health/events';
import { httpUrl } from '@/lib/safeUrl';
import { briefDateProblem, deadlineProblem } from '@/lib/dates';
import { dealWork, pieceName, pieceNumbered } from '@/lib/pieces';
import { campaignHoldMessage } from '@/lib/data/campaigns';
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
import { getStaffMember } from '@/lib/admin/staff';
import { briefDetailsSchema, briefRequestColumns, briefRequestSchema } from '@/lib/schemas/brief';
import { checkReferenceFile, storeReferenceFile, MAX_REFERENCE_FILES } from '@/lib/briefReferences';
import { ROUTES } from '@/lib/routes';

export interface BriefActionResult {
  ok: boolean;
  message: string;
}

/** The brief's own fields. Who works on it is chosen from the campaign. */
const briefInputSchema = z
  .object({
    title: z.string().trim().min(2, 'Title is required.').max(120),
    message: z.string().trim().max(4000),
    // Empty array means open to every category, same convention the RLS
    // policies use (migration 0032).
    targetCategoryIds: z.array(z.string().uuid()).default([]),
  })
  // How many creators and the content format are the brand's answers; this
  // form doesn't ask or write them. The counts are what a new offer starts
  // from: a creator who has agreed owes what their own deal says.
  .merge(briefDetailsSchema.pick({ deliverables: true, deadline: true, requiredPlatform: true, videosNeeded: true, staticsNeeded: true }));

export type BriefFormInput = z.infer<typeof briefInputSchema>;

/** `''`/empty-array reads as "not set". Only the columns admin's form
 *  owns; the brand's own answers are left as they are. */
function detailColumns(
  parsed: Pick<BriefFormInput, 'deliverables' | 'deadline' | 'requiredPlatform'> & { videosNeeded?: number | null; staticsNeeded?: number | null }
) {
  return {
    deliverables: parsed.deliverables || null,
    deadline: parsed.deadline || null,
    required_platform: parsed.requiredPlatform.length > 0 ? parsed.requiredPlatform : null,
    ...(parsed.videosNeeded !== undefined ? { videos_needed: parsed.videosNeeded } : {}),
    ...(parsed.staticsNeeded !== undefined ? { statics_needed: parsed.staticsNeeded } : {}),
  };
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
 * policy checks for BCN-made briefs, migration 0014).
 */
export async function createBrief(input: NewBriefInput): Promise<BriefActionResult & { briefId?: string }> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };

  const parsed = newBriefSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const { brandId, campaignId, ...form } = parsed.data;
  const admin = createAdminClient();
  const { data: campaign } = campaignId ? await admin.from('campaigns').select('brand_id, status, due_on, starts_on').eq('id', campaignId).maybeSingle() : { data: null };
  if (campaignId && !campaign) return { ok: false, message: 'That campaign no longer exists.' };
  if (campaign && campaign.brand_id !== brandId) return { ok: false, message: 'That campaign belongs to another brand.' };
  if (campaign && (campaign.status === 'completed' || campaign.status === 'cancelled')) return { ok: false, message: 'This campaign is closed, so a brief can’t be added to it.' };
  const late = deadlineProblem(form.deadline, 'Deadline') ?? briefDateProblem(form.deadline, campaign);
  if (late) return { ok: false, message: late };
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
  if (error || !data) return { ok: false, message: error?.code === '23514' ? error.message : 'Could not create the brief.' };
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
  if (error) return failed('brief', `Could not save ${checked.file.name}.`, error);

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

/**
 * Declines a brand's request, with a reason they are emailed. The campaign
 * made for it goes with it, unless it holds other work.
 */
export async function declineBriefRequest(briefId: string, brandId: string, reason: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const text = reason.trim();
  if (text.length < 5) return { ok: false, message: 'Give the brand a reason.' };
  if (text.length > 2000) return { ok: false, message: 'Keep the reason under 2,000 characters.' };

  const admin = createAdminClient();
  const { data: declined, error } = await admin
    .from('briefs')
    .update({ review_status: 'declined' })
    .eq('id', briefId)
    .eq('origin', 'brand')
    .eq('review_status', 'pending')
    .select('title, campaign_id')
    .maybeSingle();
  if (error || !declined) return { ok: false, message: 'Only a request still waiting for review can be declined.' };

  const { count: others } = await admin.from('briefs').select('id', { count: 'exact', head: true }).eq('campaign_id', declined.campaign_id).neq('id', briefId).neq('review_status', 'declined');
  if (!others) await admin.from('campaigns').update({ status: 'cancelled' }).eq('id', declined.campaign_id).in('status', ['draft', 'requested']);

  const { data: brand } = await admin.from('brands').select('name, contact_email').eq('id', brandId).maybeSingle();
  if (brand?.contact_email) {
    const { subject, html } = brandBriefReviewedEmail(brand.name, declined.title, 'declined', text);
    queueEmail(brand.contact_email, subject, html, { context: { briefId, brandId } });
  }
  await logBriefEvent({ briefId, actor: session.email, summary: `Declined the request: "${text}"` });

  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.admin.briefs);
  revalidatePath(ROUTES.admin.campaigns);
  revalidatePath(ROUTES.brand.campaigns);
  return { ok: true, message: 'Declined. The brand is emailed your reason.' };
}

export type BriefSaveIntent = 'save' | 'accept';

const SAVE_MESSAGE: Record<BriefSaveIntent, string> = {
  save: 'Saved.',
  accept: 'Accepted. The brand is emailed.',
};

/**
 * Saves BCN's edits to a brief, and with `intent: 'accept'` approves a brand's
 * request at the same time, so one click keeps the edits and does the step.
 * The brand is emailed. Choosing creators (an offer each) and opening a brief
 * to apply are done from the campaign (app/actions/campaign.ts), never here.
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

  const admin = createAdminClient();
  const { data: current } = await admin
    .from('briefs')
    .select('title, origin, review_status, deadline, campaign_id')
    .eq('id', briefId)
    .maybeSingle();
  if (!current) return { ok: false, message: 'Brief not found.' };
  const { data: campaign } = await admin.from('campaigns').select('status, due_on, starts_on').eq('id', current.campaign_id).maybeSingle();
  if (campaign && (campaign.status === 'completed' || campaign.status === 'cancelled')) return { ok: false, message: 'This campaign is closed, so its briefs can’t be edited.' };
  const late = deadlineProblem(parsed.data.deadline, 'Deadline', current.deadline) ?? (parsed.data.deadline === current.deadline ? null : briefDateProblem(parsed.data.deadline, campaign));
  if (late) return { ok: false, message: late };
  if (intent === 'accept' && !(current.origin === 'brand' && current.review_status === 'pending')) return { ok: false, message: 'Only a request still waiting for review can be accepted.' };
  const approving = intent === 'accept';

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
    })
    .eq('id', briefId);
  if (error) return error.code === '23514' ? { ok: false, message: error.message } : failed('brief', 'Could not update the brief.', error);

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

  await logBriefEvent({ briefId, actor: session.email, summary: intent === 'accept' ? 'Accepted the request' : 'Edited the brief' });

  revalidatePath(ROUTES.admin.briefs);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.creator.opportunities);
  return { ok: true, message: SAVE_MESSAGE[intent] };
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
  if (error) return failed('brief', 'Could not remove this creator.', error);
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
  if (error) return failed('brief', 'Could not delete this brief.', error);

  revalidatePath(`${ROUTES.admin.brands}/${brandId}`);
  return { ok: true, message: 'Deleted.' };
}

/** Which admin runs this brief (migration 0042). Empty clears it. */
export async function setBriefOwner(briefId: string, brandId: string, ownerEmail: string): Promise<BriefActionResult> {
  const session = await getAdminSession();
  if (!session) return { ok: false, message: ADMIN_SESSION_ENDED };
  const owner = ownerEmail.trim().toLowerCase();
  if (owner && !(await getStaffMember(owner))) return { ok: false, message: 'Pick someone on the BCN team.' };

  const { error } = await createAdminClient().from('briefs').update({ owner_email: owner || null }).eq('id', briefId);
  if (isMissingSchema(error)) return { ok: false, message: NEEDS_0042 };
  if (error) return failed('brief', 'Could not save that.', error);

  await logBriefEvent({ briefId, actor: session.email, summary: owner ? `${owner} now runs this brief` : 'Nobody runs this brief now' });
  revalidatePath(`${ROUTES.admin.brands}/${brandId}/briefs/${briefId}`);
  revalidatePath(ROUTES.admin.briefs);
  return { ok: true, message: owner ? 'Saved.' : 'Cleared.' };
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
  if (error) return failed('brief', 'Could not save the note.', error);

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
  if (error) return failed('brief', 'Could not send the message.', error);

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

  if (decision !== 'approved' && decision !== 'rejected') return { ok: false, message: 'Approve it or ask for changes.' };
  const trimmedFeedback = decision === 'rejected' ? feedback?.trim() || null : null;
  if (decision === 'rejected' && !trimmedFeedback) return { ok: false, message: 'Say what to change, so the creator knows.' };
  if (trimmedFeedback && trimmedFeedback.length > 2000) return { ok: false, message: 'Keep the note under 2,000 characters.' };

  const admin = createAdminClient();
  // `type: 'video'` is filtered at the query: a script is never a review
  // item. Only work waiting on a review can be answered, or approved work
  // sent back (the database refuses that once it has been invoiced).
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
    .eq('brief_id', briefId)
    .in('status', decision === 'approved' ? ['pending_admin', 'pending_brand'] : ['pending_admin', 'pending_brand', 'approved'])
    .select('*')
    .maybeSingle();
  if (error) return { ok: false, message: error.code === '23514' ? error.message : 'Could not save that review.' };
  if (!updated) return { ok: false, message: 'This has already been reviewed. Refresh to see where it stands.' };

  const [contact, brief, { data: deal }] = await Promise.all([
    getCreatorContact(admin, updated.creator_id),
    admin.from('briefs').select('*').eq('id', updated.brief_id).maybeSingle(),
    admin.from('brief_creator_tracking').select('*').eq('brief_id', updated.brief_id).eq('creator_id', updated.creator_id).maybeSingle(),
  ]);
  const briefTitle = brief.data?.title ?? 'your campaign';
  const slot = updated.slot ?? 1;
  // "Video 2" or "Static 1" when the creator owes more than one.
  const label = pieceName(slot, dealWork(deal, brief.data ?? { videos_needed: 1 }));
  const which = label === 'Video' || label === 'Static' ? label.toLowerCase() : label;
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
      const { subject, html } = videoApprovedEmail(contact.fullName, briefTitle, which);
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
      const { subject, html } = revisionRequestedEmail(contact.fullName, briefTitle, which);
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
  if (!Number.isInteger(slot) || slot < 1 || slot > 40) return { ok: false, message: 'Pick what it is for.' };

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
  // A script goes to someone working on the brief, on a campaign that is running.
  const [{ data: link }, { data: where }] = await Promise.all([
    admin.from('brief_creators').select('decision').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle(),
    admin.from('briefs').select('campaign_id').eq('id', briefId).maybeSingle(),
  ]);
  if (link?.decision !== 'accepted') return { ok: false, message: 'They haven’t agreed to this brief yet.' };
  const held = where?.campaign_id ? await campaignHoldMessage(where.campaign_id) : null;
  if (held) return { ok: false, message: held };
  // Every script they have, matched to the slot here rather than in the
  // query, so this works before migration 0050 adds `slot` (all slot 1).
  const { data: scripts, error: fetchError } = await admin
    .from('deliverables')
    .select('*')
    .eq('brief_id', briefId)
    .eq('creator_id', creatorId)
    .eq('type', 'script');
  if (fetchError) return failed('brief', 'Could not check the existing script.', fetchError);
  const existing = (scripts ?? []).find((d) => (d.slot ?? 1) === slot) ?? null;
  const firstScript = (scripts ?? []).length === 0;

  if (existing) {
    const { error } = await admin
      .from('deliverables')
      .update({ content: content, admin_decided_at: new Date().toISOString() })
      .eq('id', existing.id);
    if (error) return failed('brief', 'Could not update the script.', error);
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
    if (error) return failed('brief', 'Could not share the script.', error);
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
    summary: `${existing ? 'Updated' : 'Shared'} the script${slot > 1 ? ` for ${pieceNumbered(slot)}` : ''} for ${names.get(creatorId) ?? 'a creator'}`,
  });
  return { ok: true, message: 'Shared.' };
}
