import 'server-only';
import { logBriefEvent } from '@/lib/activity';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCreatorContact } from '@/lib/data/admin';
import { setAutoDueDate } from '@/lib/data/autoDue';
import { campaignHoldMessage } from '@/lib/data/campaigns';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { queueEmail } from '@/lib/email';
import { scriptSharedEmail } from '@/lib/emails/creator';
import { brandScriptApprovalEmail } from '@/lib/emails/brand';
import { failed } from '@/lib/health/events';
import { pieceNumbered } from '@/lib/pieces';

/**
 * The brief's own script, given to a creator who has signed and has none yet
 * (migration 0063). Quiet when there is nothing to share.
 */
export async function shareBriefScript(briefId: string, creatorId: string, actor: string): Promise<boolean> {
  const admin = createAdminClient();
  const [{ data: brief }, { count }, { data: link }] = await Promise.all([
    admin.from('briefs').select('*').eq('id', briefId).maybeSingle(),
    admin.from('deliverables').select('id', { count: 'exact', head: true }).eq('brief_id', briefId).eq('creator_id', creatorId).eq('type', 'script'),
    admin.from('brief_creators').select('mou_received_at').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle(),
  ]);
  if (!brief?.script_link || count || !link?.mou_received_at) return false;
  return (await shareScriptFor(briefId, creatorId, brief.script_link, actor)).ok;
}

/** Whether the brand approves scripts on this brief (migration 0069). */
export async function brandApprovesScripts(briefId: string): Promise<boolean> {
  const { data, error } = await createAdminClient().from('brief_plan').select('approve_scripts').eq('brief_id', briefId).maybeSingle();
  return !error && Boolean(data?.approve_scripts);
}

/**
 * What happens the moment a creator can see a script: their email (for the
 * first one) and, with no product to wait for, the video due date.
 */
export async function scriptReachedCreator(briefId: string, creatorId: string, first: boolean): Promise<void> {
  if (!first) return;
  const admin = createAdminClient();
  const [contact, brief] = await Promise.all([
    getCreatorContact(admin, creatorId),
    admin.from('briefs').select('title, product_needed').eq('id', briefId).maybeSingle(),
  ]);
  if (contact?.email) {
    const { subject, html } = scriptSharedEmail(contact.fullName, brief.data?.title ?? 'your campaign');
    queueEmail(contact.email, subject, html, { context: { briefId, creatorId } });
  }
  // No product to wait for: the clock starts with the script, unless BCN
  // already set a due date (lib/data/autoDue.ts).
  if (brief.data && !brief.data.product_needed) await setAutoDueDate(admin, briefId, creatorId, { onlyIfEmpty: true });
}

async function tellBrandAboutScript(briefId: string, creatorId: string): Promise<void> {
  const admin = createAdminClient();
  const [{ data: brief }, { data: creator }] = await Promise.all([
    admin.from('briefs').select('title, brand_id').eq('id', briefId).maybeSingle(),
    admin.from('creators').select('full_name').eq('id', creatorId).maybeSingle(),
  ]);
  if (!brief) return;
  const { data: brand } = await admin.from('brands').select('name, contact_email, status').eq('id', brief.brand_id).maybeSingle();
  if (!brand?.contact_email || brand.status !== 'active') return;
  const mail = brandScriptApprovalEmail(brand.name, brief.title, creator?.full_name ?? 'a creator');
  queueEmail(brand.contact_email, mail.subject, mail.html, { context: { briefId, brandId: brief.brand_id, creatorId } });
}

/**
 * Shares or updates one script for one creator. This is the one place a
 * creator's script is written. When the brand approves scripts on the brief it
 * goes to the brand first, and the creator sees nothing until the brand says yes.
 */
export async function shareScriptFor(
  briefId: string,
  creatorId: string,
  content: string,
  actor: string,
  slot = 1
): Promise<{ ok: boolean; message: string }> {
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
  const firstVisible = !(scripts ?? []).some((d) => d.status === 'approved');
  const gated = await brandApprovesScripts(briefId);
  if (existing && existing.content === content && (existing.status === 'approved' || existing.status === 'pending_brand')) {
    return { ok: false, message: 'That is the script already there.' };
  }
  const state = gated
    ? { status: 'pending_brand' as const, rejected_by: null, feedback: null }
    : { status: 'approved' as const, rejected_by: null, feedback: null };

  if (existing) {
    const { error } = await admin
      .from('deliverables')
      .update({ content, ...state, admin_decided_at: new Date().toISOString() })
      .eq('id', existing.id);
    if (error) return error.code === '23514' ? { ok: false, message: error.message } : failed('brief', 'Could not update the script.', error);
  } else {
    const { error } = await admin.from('deliverables').insert({
      brief_id: briefId,
      creator_id: creatorId,
      type: 'script',
      content,
      status: state.status,
      admin_decided_at: new Date().toISOString(),
      ...(slot > 1 ? { slot } : {}),
    });
    if (isMissingSchema(error)) return { ok: false, message: 'A script per video needs migration 0050. Apply it in the Supabase SQL Editor first.' };
    if (error) return error.code === '23514' ? { ok: false, message: error.message } : failed('brief', 'Could not share the script.', error);
  }

  if (gated) await tellBrandAboutScript(briefId, creatorId);
  // Only their first script is worth an email; an edit isn't a new "your script is ready" moment.
  else await scriptReachedCreator(briefId, creatorId, firstVisible);

  const { data: who } = await admin.from('creators').select('full_name').eq('id', creatorId).maybeSingle();
  await logBriefEvent({
    briefId,
    creatorId,
    actor,
    summary: `${gated ? 'Sent the brand' : existing ? 'Updated' : 'Shared'} the script${slot > 1 ? ` for ${pieceNumbered(slot)}` : ''} for ${who?.full_name ?? 'a creator'}`,
  });
  return { ok: true, message: gated ? 'Sent to the brand. The creator sees it once the brand approves.' : 'Shared.' };
}

/** The switch was turned off: scripts still waiting on the brand go to their creators. */
export async function releaseWaitingScripts(briefId: string): Promise<number> {
  const admin = createAdminClient();
  const { data: scripts } = await admin.from('deliverables').select('id, creator_id, status').eq('brief_id', briefId).eq('type', 'script');
  const waiting = (scripts ?? []).filter((d) => d.status !== 'approved');
  for (const d of waiting) {
    const first = !(scripts ?? []).some((x) => x.creator_id === d.creator_id && x.status === 'approved');
    const { error } = await admin.from('deliverables').update({ status: 'approved', rejected_by: null, feedback: null }).eq('id', d.id);
    if (!error) await scriptReachedCreator(briefId, d.creator_id, first);
  }
  return waiting.length;
}
