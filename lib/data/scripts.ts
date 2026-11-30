import 'server-only';
import { logBriefEvent } from '@/lib/activity';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCreatorContact } from '@/lib/data/admin';
import { setAutoDueDate } from '@/lib/data/autoDue';
import { campaignHoldMessage } from '@/lib/data/campaigns';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { queueEmail } from '@/lib/email';
import { scriptSharedEmail } from '@/lib/emails/creator';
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

/** Shares or updates one script for one creator. */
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

  const { data: who } = await admin.from('creators').select('full_name').eq('id', creatorId).maybeSingle();
  await logBriefEvent({
    briefId,
    creatorId,
    actor,
    summary: `${existing ? 'Updated' : 'Shared'} the script${slot > 1 ? ` for ${pieceNumbered(slot)}` : ''} for ${who?.full_name ?? 'a creator'}`,
  });
  return { ok: true, message: 'Shared.' };
}
