import type { Brief, Deal } from '@/lib/types';

/**
 * What a creator makes on a brief: videos, static posts, or both (migration
 * 0062). Each is one "piece" with its own slot on the deliverables table:
 * 1 to 20 are videos, 21 to 40 are statics (21 is Static 1). What a creator
 * owes is their deal; the brief is only what a new offer starts from.
 */
export interface Work {
  videos: number;
  statics: number;
}

export interface PaidWork extends Work {
  feePerVideo: number;
  feePerStatic: number;
}

const STATIC_OFFSET = 20;
export const isStaticSlot = (slot: number) => slot > STATIC_OFFSET;

/** Every slot for this much work, videos first. */
export function workSlots(w: Work): number[] {
  return [...Array.from({ length: w.videos }, (_, i) => i + 1), ...Array.from({ length: w.statics }, (_, i) => STATIC_OFFSET + i + 1)];
}

/** "Video 2", "Static 1"; just "Video" or "Static" when there is only one of that kind. */
export function pieceName(slot: number, w: Work): string {
  if (isStaticSlot(slot)) return w.statics > 1 ? `Static ${slot - STATIC_OFFSET}` : 'Static';
  return w.videos > 1 ? `Video ${slot}` : 'Video';
}

/** The same without knowing how many there are: always numbered. */
export const pieceNumbered = (slot: number) => (isStaticSlot(slot) ? `Static ${slot - STATIC_OFFSET}` : `Video ${slot}`);

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** "2 videos", "1 static", "2 videos and 3 statics". */
export function workText(w: Work): string {
  return [w.videos ? count(w.videos, 'video') : null, w.statics ? count(w.statics, 'static') : null].filter(Boolean).join(' and ') || 'Nothing set';
}

/** What to call it when both kinds are possible: "videos", "statics" or "deliverables". */
export function workNoun(w: Work): string {
  if (w.videos && w.statics) return 'deliverables';
  return w.statics ? 'statics' : 'videos';
}

export const workTotal = (w: PaidWork) => w.videos * w.feePerVideo + w.statics * w.feePerStatic;

/** "2 videos × ₹5,000 + 1 static × ₹800". */
export function workSum(w: PaidWork): string {
  const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
  return [w.videos ? `${count(w.videos, 'video')} × ${inr(w.feePerVideo)}` : null, w.statics ? `${count(w.statics, 'static')} × ${inr(w.feePerStatic)}` : null].filter(Boolean).join(' + ');
}

/** What each creator on a brief is asked for. A brief with no counts is one video. */
export function briefWork(b: { videos_needed: number | null; statics_needed?: number | null }): Work {
  return { videos: b.videos_needed ?? (b.statics_needed ? 0 : 1), statics: b.statics_needed ?? 0 };
}

/** What a creator owes: their deal, or what the brief asks for when there isn't one. */
export function dealWork(deal: { videos: number | null; statics?: number | null } | null | undefined, brief: Pick<Brief, 'videos_needed'> & { statics_needed?: number | null }): Work {
  return deal ? { videos: deal.videos ?? 1, statics: deal.statics ?? 0 } : briefWork(brief);
}

/** A deal with its fees, for totals. Before migration 0062 there are no statics. */
export function paidWork(d: Pick<Deal, 'videos' | 'rate_per_video'> & { statics?: number | null; rate_per_static?: number | null }): PaidWork {
  return { videos: d.videos ?? 1, statics: d.statics ?? 0, feePerVideo: d.rate_per_video ?? 0, feePerStatic: d.rate_per_static ?? 0 };
}

/** The same for one offer in the history. */
export function offerWork(o: { videos: number; fee_per_video: number; statics?: number | null; fee_per_static?: number | null }): PaidWork {
  return { videos: o.videos, statics: o.statics ?? 0, feePerVideo: o.fee_per_video, feePerStatic: o.fee_per_static ?? 0 };
}
