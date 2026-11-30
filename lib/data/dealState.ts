import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { paidWork } from '@/lib/pieces';

/**
 * What the older per-brief screens need to know before they change a
 * creator's record, so they can't contradict the campaign, offer and invoice
 * rules: is the creator's deal agreed, are all their videos approved, and is
 * their invoice for the campaign paid.
 */
export async function dealState(briefId: string, creatorId: string) {
  const admin = createAdminClient();
  const [{ data: deal }, { data: brief }, { data: videos }] = await Promise.all([
    admin.from('brief_creator_tracking').select('*').eq('brief_id', briefId).eq('creator_id', creatorId).maybeSingle(),
    admin.from('briefs').select('campaign_id').eq('id', briefId).maybeSingle(),
    admin.from('deliverables').select('id').eq('brief_id', briefId).eq('creator_id', creatorId).eq('type', 'video').eq('status', 'approved'),
  ]);
  const { data: invoices } = brief?.campaign_id
    ? await admin.from('invoices').select('status').eq('campaign_id', brief.campaign_id).eq('creator_id', creatorId).neq('status', 'void')
    : { data: [] as { status: string }[] };
  const work = deal ? paidWork(deal) : { videos: 1, statics: 0 };
  const owed = work.videos + work.statics;
  return {
    agreed: deal?.offer_state === 'accepted',
    approvedAll: (videos ?? []).length >= owed,
    approved: (videos ?? []).length,
    owed,
    hasInvoice: (invoices ?? []).length > 0,
    paid: (invoices ?? []).some((i) => i.status === 'paid'),
  };
}
