import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isMissingSchema } from '@/lib/data/schemaGuard';
import { adRightsExpiry, type AdRightsMonths } from '@/lib/domain/money';
import { paidWork, workSum, workTotal } from '@/lib/pieces';

/**
 * What the creator's side panel needs for the things that go wrong: extra
 * days, a product problem, brand comments left on approved videos, and ad
 * rights. BCN's pages only.
 */
export interface AdRightsExtension {
  id: string;
  months: number;
  fee: number;
  state: 'proposed' | 'accepted' | 'declined' | 'withdrawn';
  paidOn: string | null;
}

export interface CreatorExtras {
  extraDays: number;
  problem: { kind: 'late' | 'lost' | 'damaged'; note: string | null } | null;
  /** The agreed lines in words, to carry into the agreement. */
  terms: string | null;
  /** The content fee on their deal, for working out part payment. */
  contentFee: number;
  total: number;
  adRights: { months: number; expiresOn: string | null; extensions: AdRightsExtension[] } | null;
  /** Brand comments on approved videos that BCN hasn't ignored or acted on. */
  comments: { deliverableId: string; body: string; at: string }[];
}

/** When ad rights end: from the day the last video was approved, plus every extension the creator agreed to. */
export function adRightsEnd(approvedAt: (string | null)[], months: number, extensionMonths: number[]): string | null {
  const dates = approvedAt.filter((d): d is string => Boolean(d)).sort();
  if (!dates.length) return null;
  const start = new Date(dates[dates.length - 1]);
  const total = months + extensionMonths.reduce((a, b) => a + b, 0);
  return adRightsExpiry(start, total as AdRightsMonths).toISOString().slice(0, 10);
}

export async function getCreatorExtras(briefId: string): Promise<Record<string, CreatorExtras>> {
  const admin = createAdminClient();
  const [links, deals, videos, extensions, comments] = await Promise.all([
    admin.from('brief_creators').select('*').eq('brief_id', briefId),
    admin.from('brief_creator_tracking').select('*').eq('brief_id', briefId).eq('offer_state', 'accepted'),
    admin.from('deliverables').select('id, creator_id, status, admin_decided_at').eq('brief_id', briefId).eq('type', 'video'),
    admin.from('ad_rights_extensions').select('*').eq('brief_id', briefId).order('proposed_at'),
    admin.from('video_comments').select('*').eq('brief_id', briefId).order('created_at', { ascending: false }),
  ]);
  if (extensions.error && !isMissingSchema(extensions.error)) throw extensions.error;

  const out: Record<string, CreatorExtras> = {};
  for (const l of links.data ?? []) {
    const deal = (deals.data ?? []).find((d) => d.creator_id === l.creator_id);
    const mine = (videos.data ?? []).filter((v) => v.creator_id === l.creator_id);
    const ext = (extensions.data ?? [])
      .filter((e) => e.creator_id === l.creator_id)
      .map((e) => ({ id: e.id, months: e.months, fee: e.fee, state: e.state, paidOn: e.paid_on }));
    const work = deal ? paidWork(deal) : null;
    const approved = mine.filter((v) => v.status === 'approved');
    const allIn = work ? approved.length >= work.videos + work.statics : false;
    const lastBcn = new Map<string, string>();
    for (const c of comments.data ?? []) if (c.author === 'bcn' && !lastBcn.has(c.deliverable_id)) lastBcn.set(c.deliverable_id, c.created_at);
    out[l.creator_id] = {
      extraDays: l.extra_days ?? 0,
      problem: l.product_problem ? { kind: l.product_problem, note: l.product_problem_note ?? null } : null,
      terms: work && workTotal(work) > 0 ? `${workSum(work)} = ₹${workTotal(work).toLocaleString('en-IN')}` : null,
      contentFee: work ? work.videos * work.feePerVideo + work.statics * work.feePerStatic : 0,
      total: work ? workTotal(work) : 0,
      adRights: deal?.ad_rights_months
        ? {
            months: deal.ad_rights_months,
            expiresOn: allIn ? adRightsEnd(approved.map((v) => v.admin_decided_at), deal.ad_rights_months, ext.filter((e) => e.state === 'accepted').map((e) => e.months)) : null,
            extensions: ext,
          }
        : null,
      comments: (comments.data ?? [])
        .filter((c) => c.author === 'brand' && !c.dismissed_at && approved.some((v) => v.id === c.deliverable_id && (!v.admin_decided_at || c.created_at > v.admin_decided_at)))
        .filter((c) => !lastBcn.has(c.deliverable_id) || lastBcn.get(c.deliverable_id)! < c.created_at)
        .map((c) => ({ deliverableId: c.deliverable_id, body: c.body, at: c.created_at })),
    };
  }
  return out;
}
