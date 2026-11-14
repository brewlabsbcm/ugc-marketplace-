'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getApprovedCreator } from '@/lib/auth/current';
import { SESSION_ENDED_MESSAGE } from '@/lib/auth/messages';
import { checkAgreementFile, storeAgreementFile } from '@/lib/agreements';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { isHttpUrl } from '@/lib/safeUrl';
import { logBriefEvent } from '@/lib/activity';
import { adminBriefLink, notifyTeam } from '@/lib/notifyTeam';
import { invoiceSentUpdate } from '@/lib/teamUpdates';
import { ROUTES } from '@/lib/routes';

export interface InvoiceResult {
  ok: boolean;
  message: string;
}

/**
 * A creator sending their invoice for a finished campaign: a PDF or photo,
 * or a link to one. Saved on the campaign tracker (migration 0048), where
 * BCN's owners already look for it before paying. The tracker has no
 * creator policy, so this checks the creator is approved and on the
 * campaign, then writes with the service role, scoped to their own row.
 * FormData: briefId, and file or link.
 */
export async function submitInvoice(formData: FormData): Promise<InvoiceResult> {
  const creator = await getApprovedCreator();
  if (!creator) return { ok: false, message: SESSION_ENDED_MESSAGE };

  const briefId = String(formData.get('briefId') ?? '');
  const link = String(formData.get('link') ?? '').trim();
  const file = formData.get('file');

  const admin = createAdminClient();
  const { data: row } = await admin
    .from('brief_creators')
    .select('decision, completed_at, payment_completed_at')
    .eq('brief_id', briefId)
    .eq('creator_id', creator.id)
    .maybeSingle();
  if (!row || row.decision !== 'accepted') return { ok: false, message: 'We couldn’t find this campaign. Refresh the page.' };
  if (row.payment_completed_at) return { ok: false, message: 'This campaign is already paid, so there’s nothing to invoice.' };

  let stored: string;
  if (file instanceof File && file.size > 0) {
    const checked = await checkAgreementFile(file, 'signed');
    if (!checked.ok) return checked;
    const path = await storeAgreementFile(admin, briefId, creator.id, 'invoice', checked.file, checked.ext);
    if (!path) return { ok: false, message: 'We couldn’t upload your invoice. Try again.' };
    stored = path;
  } else if (link) {
    if (!isHttpUrl(link) || link.length > 1000) return { ok: false, message: 'Paste the full link to your invoice, starting with https://' };
    stored = link;
  } else {
    return { ok: false, message: 'Choose your invoice file, or paste a link to it.' };
  }

  const now = new Date().toISOString();
  const { error } = await admin.from('brief_creator_tracking').upsert(
    {
      brief_id: briefId,
      creator_id: creator.id,
      invoice_link: stored,
      invoice_received_at: now,
      updated_at: now,
      updated_by: creator.email ?? creator.full_name,
    },
    { onConflict: 'brief_id,creator_id' }
  );
  if (isMissingSchema(error)) return { ok: false, message: 'Invoices aren’t switched on yet. Email it to brew@blackcoffee.media.' };
  if (error) return { ok: false, message: 'We couldn’t save your invoice. Try again.' };

  const { data: brief } = await admin.from('briefs').select('title, brand_id').eq('id', briefId).maybeSingle();
  await notifyTeam(invoiceSentUpdate(creator.full_name, brief?.title ?? 'a campaign', await adminBriefLink(brief?.brand_id, briefId)));
  await logBriefEvent({ briefId, creatorId: creator.id, actor: creator.full_name, summary: `${creator.full_name} sent their invoice` });

  revalidatePath(ROUTES.creator.earnings);
  revalidatePath(ROUTES.creator.briefs);
  return { ok: true, message: 'Invoice sent. BCN pays within 15 days.' };
}
