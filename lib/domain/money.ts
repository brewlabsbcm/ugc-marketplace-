/**
 * The money of one job, from docs/BCN_PROTOTYPE_PROMPT.md ("Money"). Three
 * lines and no others: content fee (per video), ad rights (for 1, 3, 6 or 12
 * months) and posting on the creator's own page. A brief ticks the lines it
 * needs and sets each amount. The creator sees the breakdown and one total.
 * The brief also holds "maximum we can pay" per creator, which creators and
 * brands never see. There is no brand price, margin or billing here.
 * No imports: used by the server, the database checks' mirror and the tests.
 */

export const AD_RIGHTS_MONTHS = [1, 3, 6, 12] as const;
export type AdRightsMonths = (typeof AD_RIGHTS_MONTHS)[number];

export interface MoneyLines {
  /** Number of videos the creator makes on this brief. */
  videos: number;
  /** Content fee for ONE video, whole rupees. */
  contentFeePerVideo: number;
  /** Null when the brief does not need ad rights. */
  adRightsMonths: AdRightsMonths | null;
  adRightsFee: number;
  /** Posting on the creator's own page. 0 when not needed. */
  postingFee: number;
}

export interface MoneyBreakdown {
  content: number;
  adRights: number;
  posting: number;
  total: number;
}

const isRupees = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 10_000_000;

/** Why these lines cannot be saved, or null when they are fine. */
export function moneyLinesProblem(l: MoneyLines): string | null {
  if (!Number.isInteger(l.videos) || l.videos < 1 || l.videos > 20) return 'A job needs between 1 and 20 videos.';
  if (!isRupees(l.contentFeePerVideo) || l.contentFeePerVideo < 1) return 'Set the content fee for one video.';
  if (!isRupees(l.adRightsFee) || !isRupees(l.postingFee)) return 'Amounts must be whole rupees, not negative.';
  if (l.adRightsMonths === null && l.adRightsFee !== 0) return 'Ad rights has an amount but no period. Pick 1, 3, 6 or 12 months, or clear the amount.';
  if (l.adRightsMonths !== null && !(AD_RIGHTS_MONTHS as readonly number[]).includes(l.adRightsMonths)) return 'Ad rights run for 1, 3, 6 or 12 months.';
  if (l.adRightsMonths !== null && l.adRightsFee < 1) return 'Set the amount for ad rights, or untick it.';
  return null;
}

/** The breakdown a creator sees. Content fee is per video times the number of videos. */
export function breakdown(l: MoneyLines): MoneyBreakdown {
  const content = l.videos * l.contentFeePerVideo;
  const adRights = l.adRightsMonths === null ? 0 : l.adRightsFee;
  const posting = l.postingFee;
  return { content, adRights, posting, total: content + adRights + posting };
}

/** True when a total is above the hidden maximum, so BCN is warned before accepting it. */
export function exceedsMaximum(total: number, maximum: number | null): boolean {
  return maximum !== null && total > maximum;
}

/** Last day of ad rights: the same day N months later, clamped to the end of a shorter month. */
export function adRightsExpiry(start: Date, months: AdRightsMonths): Date {
  const y = start.getUTCFullYear();
  const m = start.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(start.getUTCDate(), lastDay)));
}

/** What a creator may be shown. The maximum is never part of it. */
export function creatorView(l: MoneyLines): MoneyBreakdown & { adRightsMonths: AdRightsMonths | null } {
  return { ...breakdown(l), adRightsMonths: l.adRightsMonths };
}

export type WorkState = 'not_signed' | 'signed_no_video' | 'video_sent';

/**
 * What BCN owes one creator when the brand cancels midway (prompt, "When
 * things go wrong"). BCN decides; this only proposes the figure. Not signed:
 * nothing. Signed with no video: nothing, or a small fee BCN chooses. Video
 * sent: the full content fee. Ad rights and posting only if used.
 */
export function cancellationSettlement(args: {
  state: WorkState;
  lines: MoneyLines;
  /** Small fee BCN chooses for signed work with no video; ignored in other states. */
  smallFee?: number;
  adRightsUsed?: boolean;
  postingDone?: boolean;
}): { amount: number; basis: string } {
  const b = breakdown(args.lines);
  if (args.state === 'not_signed') return { amount: 0, basis: 'Not signed: nothing owed.' };
  if (args.state === 'signed_no_video') {
    const fee = Math.max(0, Math.min(Math.trunc(args.smallFee ?? 0), b.content));
    return { amount: fee, basis: fee ? 'Signed, no video: a small fee chosen by BCN.' : 'Signed, no video: nothing owed.' };
  }
  const amount = b.content + (args.adRightsUsed ? b.adRights : 0) + (args.postingDone ? b.posting : 0);
  return { amount, basis: 'Video sent: full content fee, plus ad rights and posting only if used.' };
}

/** Part payment when a creator is dropped after the video failed two rounds: BCN picks a share of the content fee. */
export function partPayment(lines: MoneyLines, share: number): number {
  const s = Math.min(1, Math.max(0, share));
  return Math.round(breakdown(lines).content * s);
}

/** All a creator's screen is given of a saved bank account or PAN. */
export function lastFour(value: string | null | undefined): string | null {
  return value ? value.slice(-4) : null;
}
