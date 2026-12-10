import type { InvoiceLine } from '@/lib/data/campaigns';
import { adRightsText, paidWork } from '@/lib/pieces';
import type { Deal } from '@/lib/types';

/**
 * A deal as invoice lines: videos, statics, ad rights, posting and paid revisions. The
 * creator's draft and the invoice they send are both made here, so what they
 * check is what BCN gets. `videos` and `fee_per_video` are the line's
 * quantity and rate (the names invoices were first stored with).
 */
export function invoiceLines(deal: Deal, brief: { id: string; title: string; content_format: string[] | null }): InvoiceLine[] {
  const w = paidWork(deal);
  const base = { brief_id: brief.id, title: brief.title };
  const videoFormat = brief.content_format?.find((f) => f !== 'static_post') ?? null;
  return [
    ...(w.videos ? [{ ...base, format: videoFormat, videos: w.videos, fee_per_video: w.feePerVideo, amount: w.videos * w.feePerVideo }] : []),
    ...(w.statics ? [{ ...base, format: 'static_post', videos: w.statics, fee_per_video: w.feePerStatic, amount: w.statics * w.feePerStatic }] : []),
    // The other two money lines and any paid revision, each one line of one.
    ...(w.adRightsFee ? [{ ...base, title: `${brief.title}: ${adRightsText(w.adRightsMonths).toLowerCase()}`, format: 'ad_rights', videos: 1, fee_per_video: w.adRightsFee, amount: w.adRightsFee }] : []),
    ...(w.postingFee ? [{ ...base, title: `${brief.title}: posting`, format: 'posting', videos: 1, fee_per_video: w.postingFee, amount: w.postingFee }] : []),
    ...(w.extraFee ? [{ ...base, title: `${brief.title}: paid revision`, format: 'paid_revision', videos: 1, fee_per_video: w.extraFee, amount: w.extraFee }] : []),
  ];
}
