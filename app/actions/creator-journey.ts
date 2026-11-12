'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCurrentCreator } from '@/lib/data/creator';
import { sendEmail } from '@/lib/email';
import { logBriefEvent } from '@/lib/activity';
import { signedAgreementUploadedNotifyEmail } from '@/lib/emails/creator';
import { ADMIN_EMAILS } from '@/lib/admin/credentials';
import { checkAgreementFile, storeAgreementFile } from '@/lib/agreements';
import { isHttpUrl } from '@/lib/safeUrl';
import { ROUTES } from '@/lib/routes';

export interface UploadSignedAgreementResult {
  ok: boolean;
  message: string;
}

/**
 * The creator's half of the per-brief campaign agreement: BCN uploads the
 * agreement (app/actions/journey.ts uploadAgreement), the creator downloads
 * it, signs it, and sends the signed copy back through here. Uploading does
 * not unlock anything by itself: BCN checks the copy and accepts it
 * (acceptSignedAgreement), which is what sets mou_received_at.
 *
 * Service-role client, like journey.ts: brief_creators has no creator write
 * policies, so the ownership check is here, scoped to the caller's own
 * creator_id. FormData: briefId, file.
 */
export async function uploadSignedAgreement(formData: FormData): Promise<UploadSignedAgreementResult> {
  const creator = await getCurrentCreator();
  if (!creator) return { ok: false, message: 'Your session has expired. Log in again.' };

  const briefId = String(formData.get('briefId') ?? '');
  const checked = await checkAgreementFile(formData.get('file'), 'signed');
  if (!checked.ok) return checked;

  const admin = createAdminClient();
  const { data: row, error: fetchError } = await admin
    .from('brief_creators')
    .select('mou_sent_at, mou_received_at')
    .eq('brief_id', briefId)
    .eq('creator_id', creator.id)
    .maybeSingle();

  if (fetchError || !row) return { ok: false, message: 'Could not find this agreement.' };
  if (!row.mou_sent_at) return { ok: false, message: 'This agreement is not ready to sign yet.' };
  if (row.mou_received_at) return { ok: true, message: 'Your agreement is already accepted.' };

  const path = await storeAgreementFile(admin, briefId, creator.id, 'signed', checked.file, checked.ext);
  if (!path) return { ok: false, message: 'Could not upload your file. Try again.' };

  const { error } = await admin
    .from('brief_creators')
    .update({ signed_mou_path: path, signed_mou_uploaded_at: new Date().toISOString(), signed_mou_feedback: null })
    .eq('brief_id', briefId)
    .eq('creator_id', creator.id);
  if (error) return { ok: false, message: 'Could not save your signed copy. Try again.' };

  const { data: brief } = await admin.from('briefs').select('title').eq('id', briefId).maybeSingle();
  const notify = signedAgreementUploadedNotifyEmail(creator.full_name, brief?.title ?? 'a campaign');
  await Promise.all(
    ADMIN_EMAILS.map((email) => sendEmail(email, notify.subject, notify.html, { context: { briefId, creatorId: creator.id } }))
  );
  await logBriefEvent({
    briefId,
    creatorId: creator.id,
    actor: creator.full_name,
    summary: `${creator.full_name} uploaded their signed agreement`,
  });

  revalidatePath(ROUTES.creator.briefs);
  revalidatePath(ROUTES.creator.dashboard);
  return { ok: true, message: 'Signed copy sent. BCN will check it.' };
}

/**
 * The creator's signed agreement as a link instead of a file: a Drive
 * link, or the page an e-sign site gives them. Kept where the file's path
 * would be (lib/agreementLinks.ts linkedCopy), so BCN checks and accepts
 * it the same way as an uploaded copy.
 */
export async function sendSignedAgreementLink(briefId: string, link: string): Promise<UploadSignedAgreementResult> {
  const creator = await getCurrentCreator();
  if (!creator) return { ok: false, message: 'Your session has expired. Log in again.' };

  const trimmed = link.trim();
  if (!isHttpUrl(trimmed) || trimmed.length > 1000) {
    return { ok: false, message: 'Paste the full link to your signed copy, starting with https://' };
  }

  const admin = createAdminClient();
  const { data: row, error: fetchError } = await admin
    .from('brief_creators')
    .select('mou_sent_at, mou_received_at')
    .eq('brief_id', briefId)
    .eq('creator_id', creator.id)
    .maybeSingle();

  if (fetchError || !row) return { ok: false, message: 'Could not find this agreement.' };
  if (!row.mou_sent_at) return { ok: false, message: 'This agreement is not ready to sign yet.' };
  if (row.mou_received_at) return { ok: true, message: 'Your agreement is already accepted.' };

  const { error } = await admin
    .from('brief_creators')
    .update({ signed_mou_path: trimmed, signed_mou_uploaded_at: new Date().toISOString(), signed_mou_feedback: null })
    .eq('brief_id', briefId)
    .eq('creator_id', creator.id);
  if (error) return { ok: false, message: 'Could not save your link. Try again.' };

  const { data: brief } = await admin.from('briefs').select('title').eq('id', briefId).maybeSingle();
  const notify = signedAgreementUploadedNotifyEmail(creator.full_name, brief?.title ?? 'a campaign');
  await Promise.all(
    ADMIN_EMAILS.map((email) => sendEmail(email, notify.subject, notify.html, { context: { briefId, creatorId: creator.id } }))
  );
  await logBriefEvent({
    briefId,
    creatorId: creator.id,
    actor: creator.full_name,
    summary: `${creator.full_name} sent a link to their signed agreement`,
  });

  revalidatePath(ROUTES.creator.briefs);
  revalidatePath(ROUTES.creator.dashboard);
  return { ok: true, message: 'Signed copy sent. BCN will check it.' };
}
