import type { Work } from '@/lib/pieces';

/**
 * What an offer form starts with: the brief's money lines, or, when a total is
 * given (the budget, or what an applicant asked for), those lines with the
 * content fee worked back from the total so it adds up exactly. Pure, tested.
 */
export interface OfferDefaults {
  feePerVideo: number;
  feePerStatic: number;
  adRightsMonths: number | null;
  adRightsFee: number;
  postingFee: number;
}

export interface BriefLines {
  content_fee_per_video: number;
  ad_rights_months: number | null;
  ad_rights_fee: number;
  posting_fee: number;
}

/** Fees for `work` adding up to `total` where whole rupees allow: statics rounded down to the hundred. */
function splitContent(total: number, w: Work): { feePerVideo: number; feePerStatic: number } {
  if (total < 1) return { feePerVideo: 0, feePerStatic: 0 };
  if (w.videos && !w.statics) return { feePerVideo: Math.floor(total / w.videos), feePerStatic: 0 };
  if (w.statics && !w.videos) return { feePerVideo: 0, feePerStatic: Math.floor(total / w.statics) };
  const each = Math.floor(total / (w.videos + w.statics));
  const startAt = each >= 500 ? Math.floor(each / 100) * 100 : each;
  for (let k = 0; k <= w.videos; k++) {
    const staticFee = startAt - k;
    const rest = total - w.statics * staticFee;
    if (staticFee >= 1 && rest >= w.videos && rest % w.videos === 0) return { feePerVideo: rest / w.videos, feePerStatic: staticFee };
  }
  return { feePerVideo: Math.max(1, Math.floor((total - w.statics * Math.max(1, each)) / w.videos)), feePerStatic: Math.max(1, each) };
}

export function offerDefaults(args: { total: number | null; work: Work; money: BriefLines | null }): OfferDefaults {
  const { total, work, money } = args;
  let adRightsFee = money?.ad_rights_fee ?? 0;
  let postingFee = money?.posting_fee ?? 0;
  const adRightsMonths = adRightsFee ? (money?.ad_rights_months ?? null) : null;
  if (total === null || total <= 0) {
    return { feePerVideo: work.videos ? (money?.content_fee_per_video ?? 0) : 0, feePerStatic: 0, adRightsMonths, adRightsFee, postingFee };
  }
  // A total too small to leave a content fee drops the extra lines: BCN sets them by hand.
  if (total <= adRightsFee + postingFee) return { ...splitContent(total, work), adRightsMonths: null, adRightsFee: 0, postingFee: 0 };
  const content = total - adRightsFee - postingFee;
  const split = splitContent(content, work);
  // Rupees that don't divide go on posting, or ad rights, so the total is exact.
  const left = content - split.feePerVideo * work.videos - split.feePerStatic * work.statics;
  if (left > 0 && postingFee) postingFee += left;
  else if (left > 0 && adRightsFee) adRightsFee += left;
  return { ...split, adRightsMonths, adRightsFee, postingFee };
}
