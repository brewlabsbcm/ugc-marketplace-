import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { adRightsEnd } from '@/lib/data/creatorExtras';

export interface MyAdRights {
  briefId: string;
  briefTitle: string;
  months: number;
  /** Set once all their videos on it are approved. */
  endsOn: string | null;
  extensions: { id: string; months: number; fee: number; state: 'proposed' | 'accepted' | 'declined' | 'withdrawn'; paidOn: string | null; reference: string | null }[];
}

/** A creator's own ad rights and any extension BCN asks for. `creatorId` is from their session. */
export async function getMyAdRights(creatorId: string): Promise<MyAdRights[]> {
  const admin = createAdminClient();
  const { data: deals, error } = await admin.from('brief_creator_tracking').select('*').eq('creator_id', creatorId).eq('offer_state', 'accepted').not('ad_rights_months', 'is', null);
  if (error) {
    if (isMissingSchema(error)) return [];
    throw error;
  }
  if (!deals.length) return [];
  const ids = deals.map((d) => d.brief_id);
  const [{ data: briefs }, { data: videos }, { data: extensions }] = await Promise.all([
    admin.from('briefs').select('id, title').in('id', ids),
    admin.from('deliverables').select('brief_id, status, admin_decided_at').eq('creator_id', creatorId).eq('type', 'video').in('brief_id', ids),
    admin.from('ad_rights_extensions').select('*').eq('creator_id', creatorId).in('brief_id', ids).order('proposed_at'),
  ]);
  return deals.map((d) => {
    const ext = (extensions ?? []).filter((e) => e.brief_id === d.brief_id && e.state !== 'withdrawn');
    const approved = (videos ?? []).filter((v) => v.brief_id === d.brief_id && v.status === 'approved');
    const allIn = approved.length >= (d.videos ?? 1) + (d.statics ?? 0);
    return {
      briefId: d.brief_id,
      briefTitle: briefs?.find((b) => b.id === d.brief_id)?.title ?? 'A campaign',
      months: d.ad_rights_months!,
      endsOn: allIn ? adRightsEnd(approved.map((v) => v.admin_decided_at), d.ad_rights_months!, ext.filter((e) => e.state === 'accepted').map((e) => e.months)) : null,
      extensions: ext.map((e) => ({ id: e.id, months: e.months, fee: e.fee, state: e.state, paidOn: e.paid_on, reference: e.reference })),
    };
  });
}
