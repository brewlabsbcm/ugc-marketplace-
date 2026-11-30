'use server';

import { getActiveBrand } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';

/** A brief BCN has already accepted can't be edited by the brand. */
const BRIEF_LOCKED = 'BCN has already accepted this brief, so it can’t be changed here. Message BCN on the brief to ask for a change.';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkReferenceFile, storeReferenceFile, MAX_REFERENCE_FILES, REFERENCES_BUCKET } from '@/lib/briefReferences';
import { queueEmail } from '@/lib/email';
import { brandBriefSubmittedEmail } from '@/lib/emails/brief';
import { brandMessageUpdate, briefRequestUpdate } from '@/lib/teamUpdates';
import { adminBriefLink, notifyTeam } from '@/lib/notifyTeam';
import { briefRequestColumns, briefRequestSchema, type BriefRequestInput } from '@/lib/schemas/brief';
import { logBriefEvent } from '@/lib/activity';
import { briefDateProblem, deadlineProblem } from '@/lib/dates';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { ROUTES } from '@/lib/routes';

export interface BrandPortalResult {
  ok: boolean;
  message: string;
}

const briefEditSchema = z.object({
  title: z.string().trim().min(2, 'Title is required.').max(120),
  message: z.string().trim().max(4000),
});

export type BrandBriefEditInput = z.infer<typeof briefEditSchema>;

/**
 * A brand's edit surface for its own brief, title and message only, the
 * same "basic details" admin's BriefForm exposes, deliberately not the
 * whole form: no creatorIds here, so there's no way for a brand to touch
 * the shortlist through this action. Runs under the brand's own session:
 * migration 0020's RLS policy is the real boundary on which brief this can
 * reach, and its guard trigger
 * (guard_brief_brand_edit) blocks every column but title/message even on a
 * brief this brand does own, so a crafted request past this schema still
 * can't touch brand_id/shared_at/created_by/created_at.
 */
export async function updateBriefAsBrand(briefId: string, input: BrandBriefEditInput): Promise<BrandPortalResult> {
  const parsed = briefEditSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();
  if (!(await currentBrand())) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const { data, error } = await supabase
    .from('briefs')
    .update({ title: parsed.data.title, message: parsed.data.message })
    .eq('id', briefId)
    .select('id');

  if (error) return { ok: false, message: 'Could not save those changes.' };
  if (!data || data.length === 0) return { ok: false, message: BRIEF_LOCKED };
  // BCN and creators work from this text, so a change to it is on the timeline.
  await logBriefEvent({ briefId, actor: 'The brand', summary: 'The brand edited the title or description' });

  revalidatePath(ROUTES.brand.dashboard);
  return { ok: true, message: 'Brief saved.' };
}

const brandBriefCreateSchema = briefRequestSchema;

export type BrandBriefCreateInput = BriefRequestInput;

/**
 * A brand requesting a new brief of its own, rather than receiving one from
 * admin. Inserted under the brand's own session, RLS ("brand submits own
 * brief for review", migration 0026) is what actually forces
 * origin='brand'/review_status='pending'/open_for_applications=false/
 * shared_at=null on the row, not this schema; a crafted request past this
 * action still can't insert an already-approved or already-open brief.
 * Invisible to creators and to admin's normal "everything's fine" view
 * until BCN accepts it (updateBrief in app/actions/brief.ts).
 */
export interface BrandBriefResult extends BrandPortalResult {
  briefId?: string;
}

const brandBriefColumns = briefRequestColumns;

/** The signed-in brand, only while active: a turned-off brand can't
 *  change anything even with a session still open. */
async function currentBrand(_supabase?: ReturnType<typeof createClient>) {
  return getActiveBrand();
}

/** The brief has gone to BCN: email the brand it arrived, tell the team
 *  on Slack it's waiting, and start its timeline. */
async function announceSent(
  brand: { id: string; name: string; contact_email: string | null },
  briefId: string,
  d: BrandBriefCreateInput,
  again = false
) {
  const context = { briefId, brandId: brand.id };
  await logBriefEvent({
    briefId,
    actor: brand.name,
    summary: again ? `${brand.name} updated the request and sent it again` : `${brand.name} sent this request`,
  });
  const confirmation = brandBriefSubmittedEmail(brand.name);
  if (brand.contact_email) queueEmail(brand.contact_email, confirmation.subject, confirmation.html, { context });
  await notifyTeam(briefRequestUpdate(brand.name, d.title, d.message, again, await adminBriefLink(brand.id, briefId)));
}

/**
 * A brand creating a brief: saved as a draft (BCN doesn't see it) or sent
 * to BCN for review. Inserted under the brand's own session, RLS ("brand
 * submits own brief for review", migrations 0026/0043) only lets a brand
 * insert its own brief as a draft or pending, never approved or open.
 */
export async function submitBriefAsBrand(input: BrandBriefCreateInput, send = true, campaignId?: string): Promise<BrandBriefResult> {
  const parsed = brandBriefCreateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const late = deadlineProblem(parsed.data.deadline, 'Deadline');
  if (late) return { ok: false, message: late };

  const supabase = createClient();
  const brand = await currentBrand(supabase);
  if (!brand) return { ok: false, message: SESSION_ENDED_MESSAGE };

  // Adding to one of the brand's own campaigns (read under its session, so
  // RLS only finds its own). The database checks the brand again on insert.
  let campaign: string | null = null;
  if (campaignId) {
    if (!z.string().uuid().safeParse(campaignId).success) return { ok: false, message: 'That campaign no longer exists. Go back to Campaigns.' };
    const { data: own } = await supabase.from('campaigns').select('id, status, due_on, starts_on').eq('id', campaignId).eq('brand_id', brand.id).maybeSingle();
    if (!own) return { ok: false, message: 'That campaign no longer exists. Go back to Campaigns.' };
    if (own.status === 'paused') return { ok: false, message: 'That campaign is paused. Message BCN, or try again once it carries on.' };
    if (own.status === 'completed' || own.status === 'cancelled') return { ok: false, message: 'That campaign is closed. Start a new one instead.' };
    const outside = briefDateProblem(parsed.data.deadline, own);
    if (outside) return { ok: false, message: outside };
    campaign = own.id;
  }

  const { data: created, error } = await supabase
    .from('briefs')
    .insert({
      brand_id: brand.id,
      created_by: brand.contact_email ?? 'brand',
      origin: 'brand',
      review_status: send ? 'pending' : 'draft',
      ...(campaign ? { campaign_id: campaign } : {}),
      ...brandBriefColumns(parsed.data),
    })
    .select('id')
    .single();
  if (isMissingSchema(error)) return { ok: false, message: 'Saving drafts needs migration 0043. Ask BCN to apply it.' };
  if (error || !created) return { ok: false, message: error?.code === '23514' ? error.message : 'We couldn’t save your brief. It’s still on the page; try again.' };

  if (send) await announceSent(brand, created.id, parsed.data);

  revalidatePath(ROUTES.brand.dashboard);
  revalidatePath(ROUTES.brand.campaigns);
  revalidatePath(ROUTES.brand.home);
  return {
    ok: true,
    briefId: created.id,
    message: send ? 'Sent. BCN will review it and reply here.' : 'Draft saved. Send it to BCN when it is ready.',
  };
}

/**
 * A brand changing its brief while it's still a draft or waiting for BCN,
 * and optionally sending a draft. The guard trigger (migration 0043) is the
 * real boundary: once BCN accepts a brief, what it asks for can't change.
 */
export async function saveBrandBrief(briefId: string, input: BrandBriefCreateInput, send = false): Promise<BrandBriefResult> {
  const parsed = brandBriefCreateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const supabase = createClient();
  const brand = await currentBrand(supabase);
  if (!brand) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const { data: current } = await supabase.from('briefs').select('review_status, deadline').eq('id', briefId).maybeSingle();
  if (!current) return { ok: false, message: 'This brief no longer exists. Go back to Briefs and refresh.' };
  const late = deadlineProblem(parsed.data.deadline, 'Deadline', current.deadline);
  if (late) return { ok: false, message: late };
  if (current.review_status !== 'draft' && current.review_status !== 'pending') {
    return { ok: false, message: 'BCN has already accepted this brief. Message BCN to change it.' };
  }
  const sending = send && current.review_status === 'draft';

  const { error } = await supabase
    .from('briefs')
    .update({ ...brandBriefColumns(parsed.data), ...(sending ? { review_status: 'pending' as const } : {}) })
    .eq('id', briefId);
  if (error) return { ok: false, message: error.code === '23514' ? error.message : 'Could not save those changes.' };

  if (sending) {
    // Sent again after BCN sent it back with questions (migration 0049):
    // it's back in admin's Requests, so BCN's note is cleared.
    const admin = createAdminClient();
    const { data: returned } = await admin.from('briefs').select('returned_at').eq('id', briefId).maybeSingle();
    if (returned?.returned_at) await admin.from('briefs').update({ returned_at: null, return_note: null }).eq('id', briefId);
    await announceSent(brand, briefId, parsed.data, Boolean(returned?.returned_at));
  } else if (current.review_status === 'pending') {
    await logBriefEvent({ briefId, actor: brand.name, summary: `${brand.name} edited the request` });
  }

  revalidatePath(ROUTES.brand.dashboard);
  revalidatePath(ROUTES.brand.home);
  return {
    ok: true,
    briefId,
    message: sending ? 'Sent. BCN will review it and reply here.' : current.review_status === 'draft' ? 'Draft saved.' : 'Saved. BCN sees the update.',
  };
}

/** Throws away one of the brand's own drafts (RLS only allows drafts). */
export async function deleteBrandDraft(briefId: string): Promise<BrandPortalResult> {
  // Only an active brand, and only its own draft (the brand id is part of the match, not left to row security alone).
  const brand = await currentBrand();
  if (!brand) return { ok: false, message: SESSION_ENDED_MESSAGE };
  if (!z.string().uuid().safeParse(briefId).success) return { ok: false, message: 'Could not delete this draft.' };
  const supabase = createClient();
  const { data, error } = await supabase.from('briefs').delete().eq('id', briefId).eq('brand_id', brand.id).eq('review_status', 'draft').select('id');
  if (error || !data?.length) return { ok: false, message: 'Could not delete this draft.' };
  revalidatePath(ROUTES.brand.dashboard);
  revalidatePath(ROUTES.brand.home);
  return { ok: true, message: 'Draft deleted.' };
}

/** Checks the signed-in brand owns this brief and it's still editable. */
async function editableOwnBrief(briefId: string): Promise<boolean> {
  const supabase = createClient();
  const brand = await currentBrand(supabase);
  if (!brand) return false;
  const { data } = await supabase
    .from('briefs')
    .select('id')
    .eq('id', briefId)
    .eq('brand_id', brand.id)
    .in('review_status', ['draft', 'pending'])
    .maybeSingle();
  return Boolean(data);
}

/** A reference file (photo or PDF) attached to the brand's own brief. */
export async function uploadBriefReference(formData: FormData): Promise<BrandPortalResult> {
  const briefId = String(formData.get('briefId') ?? '');
  if (!(await editableOwnBrief(briefId))) return { ok: false, message: BRIEF_LOCKED };
  const checked = await checkReferenceFile(formData.get('file'));
  if (!checked.ok) return checked;

  const admin = createAdminClient();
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

  revalidatePath(ROUTES.brand.dashboard);
  return { ok: true, message: 'Attached.' };
}

export async function removeBriefReference(fileId: string): Promise<BrandPortalResult> {
  const admin = createAdminClient();
  const { data: file } = await admin.from('brief_reference_files').select('brief_id, path').eq('id', fileId).maybeSingle();
  if (!file || !(await editableOwnBrief(file.brief_id))) return { ok: false, message: BRIEF_LOCKED };
  await admin.storage.from(REFERENCES_BUCKET).remove([file.path]);
  await admin.from('brief_reference_files').delete().eq('id', fileId);
  revalidatePath(ROUTES.brand.dashboard);
  return { ok: true, message: 'Removed.' };
}


/**
 * The brand replying on a brief's thread with BCN (migration 0042). Written
 * under the brand's own session: RLS only lets a brand post, as itself, on
 * its own briefs. The BCN team is emailed and it lands in admin's Inbox.
 */
export async function sendBriefMessageAsBrand(briefId: string, body: string): Promise<BrandPortalResult> {
  const text = body.trim();
  if (!text) return { ok: false, message: 'Write a message first.' };
  if (text.length > 4000) return { ok: false, message: 'Keep it under 4,000 characters.' };

  const supabase = createClient();
  const brand = await currentBrand();
  if (!brand) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const { error } = await supabase
    .from('brief_messages')
    .insert({ brief_id: briefId, author: 'brand', author_email: brand.contact_email, body: text });
  if (isMissingSchema(error)) return { ok: false, message: 'Messages are not switched on yet. Email BCN instead.' };
  if (error) return { ok: false, message: 'Could not send your message. Try again.' };

  const { data: brief } = await supabase.from('briefs').select('title').eq('id', briefId).maybeSingle();
  await notifyTeam(brandMessageUpdate(brand.name, brief?.title ?? 'a brief', text, await adminBriefLink(brand.id, briefId)));
  await logBriefEvent({ briefId, actor: brand.name, summary: `${brand.name} replied on the thread` });

  revalidatePath(ROUTES.brand.dashboard);
  return { ok: true, message: 'Sent to BCN.' };
}
