import { owesVideo, slotOf, videoSummary, type ShortlistEntry, pieceLabel, piecesNoun } from '@/lib/journeyStage';
import { paidWork, workTotal } from '@/lib/pieces';
import type { BriefApproval, Deliverable } from '@/lib/types';

/**
 * The campaign tracker: one row per creator on a brief, the way BCN's
 * Creators Mastersheet has one tab per campaign and one row per creator.
 * The sheet's typed "Status" column ("Product to be resent", "Pending ARKs
 * review", "ARKs reject- Reshoot", "Video to AD OPS") is worked out here
 * from what has actually happened, so nobody types or updates a status.
 *
 * Pure and client-safe, like lib/journeyStage.ts: no server-only imports.
 */

/** One product sent to a creator: the sheet's "Product 1", "Product 1 MRP"
 *  and "Size" columns. */
export interface TrackerProduct {
  name: string;
  mrp: number | null;
  size: string | null;
  link: string | null;
}

/** BCN's own columns for a creator on a brief (migration 0048). Admin only:
 *  never on a brand's or creator's read. What the creator is paid isn't
 *  here: it's the brief's creator pay, the price shown in Find work (the
 *  table's rate_per_video and videos columns are no longer used). */
export interface TrackerFields {
  /** Days from receiving the product to the video being due ("TAT"). */
  turnaroundDays: number | null;
  products: TrackerProduct[];
  /** Owners only: null for the internal team even when there is one. */
  invoiceLink: string | null;
  invoiceReceivedAt: string | null;
  /** On a brief whose product goes back after the shoot: when it came
   *  back (migration 0051). */
  productReturnedAt: string | null;
  note: string | null;
  /** Ad rights, posting and paid revisions on the deal, added up. */
  dealOtherFees?: number;
  /** The deal this creator accepted: videos and fee per video (campaign offers). The one source of what they are paid. */
  dealVideos?: number | null;
  dealFee?: number | null;
  dealStatics?: number | null;
  dealStaticFee?: number | null;
  dealState?: string | null;
}

export const EMPTY_TRACKING: TrackerFields = {
  turnaroundDays: null,
  products: [],
  invoiceLink: null,
  invoiceReceivedAt: null,
  productReturnedAt: null,
  note: null,
};

/** Who the next move is with. "Needs us" is everything BCN has to do. */
export type Who = 'bcn' | 'creator' | 'brand' | 'done' | 'out';

export const WHO_LABEL: Record<Who, string> = {
  bcn: 'Needs us',
  creator: 'With creator',
  brand: 'With brand',
  done: 'Done',
  out: 'Not going ahead',
};

/**
 * What BCN does next. The quick ones (confirm, delivered, complete, pay)
 * run straight from the row with one confirmation; the rest need a link,
 * a file or a review, so they open the creator's panel.
 */
export type NextStep =
  | 'confirm'
  | 'agreement'
  | 'check_agreement'
  | 'ship'
  | 'delivered'
  | 'script'
  | 'review'
  | 'brand_changes'
  | 'complete'
  | 'pay';

export const QUICK_STEPS: ReadonlySet<NextStep> = new Set(['delivered', 'complete']);

export const NEXT_LABEL: Record<NextStep, string> = {
  confirm: 'Confirm',
  agreement: 'Send agreement',
  check_agreement: 'Check agreement',
  ship: 'Mark shipped',
  delivered: 'Mark delivered',
  script: 'Share script',
  review: 'Review video',
  brand_changes: 'Send changes',
  complete: 'Mark done',
  pay: 'Check and pay',
};

export type StageKey =
  | 'confirm'
  | 'agreement'
  | 'agreement_wait'
  | 'agreement_check'
  | 'ship'
  | 'script'
  | 'transit'
  | 'shooting'
  | 'review'
  | 'brand'
  | 'brand_approved'
  | 'brand_changes'
  | 'reshoot'
  | 'approved'
  | 'pay'
  | 'paid'
  | 'dropped';

/** Campaign order, for sorting rows from "just started" to "paid". */
const ORDER: StageKey[] = [
  'confirm',
  'agreement',
  'agreement_wait',
  'agreement_check',
  'ship',
  'script',
  'transit',
  'shooting',
  'reshoot',
  'review',
  'brand_changes',
  'brand',
  'brand_approved',
  'approved',
  'pay',
  'paid',
  'dropped',
];
export const stageOrder = (key: StageKey) => ORDER.indexOf(key);

export interface TrackerStage {
  key: StageKey;
  /** Plain words, e.g. "Ship the product", "With brand for approval". */
  label: string;
  who: Who;
  next: NextStep | null;
  /** Things skipped on the way that someone may want to fix. */
  warnings: string[];
}

type Entry = Pick<ShortlistEntry, 'decision' | 'journey' | 'deliverables' | 'approvals'> & {
  tracking?: TrackerFields | null;
};

/**
 * The brand's latest answer on one video, if it was sent to them after the
 * creator last submitted it. Each video is sent on its own ("Video 2");
 * "Video" is Video 1, from before a creator could have more than one.
 * `approvals` is newest first.
 */
export function brandVerdictFor(approvals: BriefApproval[], video: Deliverable): BriefApproval | null {
  const slot = slotOf(video);
  const latest = approvals.find((a) => a.stage_label === `Video ${slot}` || (slot === 1 && a.stage_label === 'Video'));
  if (!latest || latest.created_at < video.submitted_at) return null;
  return latest;
}

export function trackerStage(entry: Entry, productNeeded: boolean): TrackerStage {
  const { decision, journey: j, deliverables: d } = entry;
  const warnings: string[] = [];
  const agreementDone = Boolean(j.mouReceivedAt || j.finalizedAt);
  const stage = (key: StageKey, label: string, who: Who, next: NextStep | null = null): TrackerStage => ({
    key,
    label,
    who,
    next,
    warnings,
  });

  if (decision === 'rejected') return stage('dropped', 'Not going ahead', 'out');
  if (decision === 'pending') return stage('confirm', 'Confirm creator', 'bcn', 'confirm');

  // From here on, an agreement that was skipped is flagged, not blocking:
  // the sheet's campaigns often ran it outside the platform. There's no
  // rate to agree: the creator is paid the brief's creator pay.
  const pastAgreement = Boolean(
    d.scripts.length > 0 || d.videos.length > 0 || j.shippingStatus !== 'not_shipped' || j.completedAt
  );
  if (pastAgreement && !agreementDone && !j.completedAt) warnings.push('Agreement not signed');

  if (j.paymentCompletedAt) return stage('paid', 'Paid', 'done');
  if (j.completedAt) return stage('pay', 'Pay the creator', 'bcn', 'pay');

  const videos = videoSummary(d);
  if (videos.submitted > 0) {
    // Each video is reviewed on its own (migration 0050). The row shows the
    // most urgent: BCN's moves first, then the brand's, then the creator's.
    const name = (v: Deliverable) => (videos.expected > 1 ? pieceLabel(d, slotOf(v)) : `the ${pieceLabel(d, slotOf(v)).toLowerCase()}`);
    // A video BCN approved waits on the brand (`pending_brand`), whose
    // approval is final. One still with BCN (`pending_admin`) may also have
    // been sent to the brand by hand before that was automatic.
    const waiting = d.videos.filter((v) => v.status === 'pending_admin' || v.status === 'pending_brand');
    const verdicts = waiting.map((v) => ({ v, verdict: brandVerdictFor(entry.approvals, v)?.status ?? null }));
    const changes = verdicts.find((x) => x.verdict === 'changes_requested');
    if (changes) return stage('brand_changes', `Brand wants changes on ${name(changes.v)}`, 'bcn', 'brand_changes');
    const brandOk = verdicts.find((x) => x.v.status === 'pending_admin' && x.verdict === 'approved');
    if (brandOk) return stage('brand_approved', `Brand approved ${name(brandOk.v)}`, 'bcn', 'review');
    const toReview = verdicts.find((x) => x.v.status === 'pending_admin' && x.verdict === null);
    if (toReview) return stage('review', `Review ${name(toReview.v)}`, 'bcn', 'review');
    const withBrand = verdicts.find((x) => x.v.status === 'pending_brand' || x.verdict === 'pending');
    if (withBrand) return stage('brand', `${videos.expected > 1 ? `${pieceLabel(d, slotOf(withBrand.v))} with` : 'With'} brand for approval`, 'brand');
    const reshoot = d.videos.find((v) => v.status === 'rejected');
    if (reshoot) return stage('reshoot', videos.expected > 1 ? `Changes asked on ${pieceLabel(d, slotOf(reshoot))}` : 'Changes asked', 'creator');
    if (videos.allApproved) return stage('approved', videos.expected > 1 ? `All ${piecesNoun(d)} approved` : `${pieceLabel(d, slotOf(d.videos[0]))} approved`, 'bcn', 'complete');
    return stage('shooting', `${videos.approved} of ${videos.expected} ${piecesNoun(d)} approved, shooting the rest`, 'creator');
  }

  if (!pastAgreement && !agreementDone) {
    if (!j.mouSentAt) return stage('agreement', 'Send the agreement', 'bcn', 'agreement');
    if (j.signedMouUploadedAt) return stage('agreement_check', 'Check signed agreement', 'bcn', 'check_agreement');
    return stage('agreement_wait', 'Waiting for signature', 'creator');
  }

  if (productNeeded && j.shippingStatus === 'not_shipped') return stage('ship', 'Ship the product', 'bcn', 'ship');
  if (!d.scripts.some((x) => x.status === 'approved')) {
    if (d.scripts.some((x) => x.status === 'pending_brand')) return stage('brand', 'Script with the brand', 'brand');
    if (d.scripts.some((x) => x.status === 'rejected')) return stage('script', 'Fix the script the brand sent back', 'bcn', 'script');
    return stage('script', 'Share the script', 'bcn', 'script');
  }
  if (productNeeded && j.shippingStatus === 'shipped') return stage('transit', 'Product on the way', 'creator', 'delivered');
  return stage('shooting', 'Shooting', 'creator');
}

/**
 * What this creator is paid: their agreed deal (videos and statics, times their fees).
 * Older records fall back to a total stored as a plain number (the
 * Mastersheet import stored "6000"), then to the brief's creator pay.
 */
export function payFor(entry: { journey: { commercialRate: string | null }; tracking?: TrackerFields | null }, briefPay: number | null): number | null {
  // The agreed deal is the truth: videos times fee per video.
  const t = entry.tracking;
  if (t?.dealState === 'accepted') {
    const total = workTotal(paidWork({ videos: t.dealVideos ?? null, rate_per_video: t.dealFee ?? null, statics: t.dealStatics, rate_per_static: t.dealStaticFee })) + (t.dealOtherFees ?? 0);
    if (total > 0) return total;
  }
  const recorded = entry.journey.commercialRate?.replace(/[₹,\s]/g, '');
  if (recorded && /^\d+$/.test(recorded)) return Number(recorded);
  // A creator on a campaign deal with no fee recorded has no pay yet: the brief's starting fee for applicants is not what they were offered.
  return t?.dealState ? null : briefPay;
}

/** "Total Product Cost": the MRPs added up, or null with none entered. */
export function productCost(tracking: TrackerFields | null | undefined): number | null {
  const prices = (tracking?.products ?? []).map((p) => p.mrp).filter((m): m is number => m != null);
  return prices.length ? prices.reduce((a, b) => a + b, 0) : null;
}

/** Turnaround in days from the creator's profile answer, when BCN hasn't
 *  set one for this campaign. Matches TURNAROUNDS in lib/schemas/creator. */
export function profileTurnaroundDays(turnaround: string | null | undefined): number | null {
  if (turnaround === '48h') return 2;
  if (turnaround === '3_5_days') return 5;
  if (turnaround === 'week_plus') return 7;
  return null;
}

export const DEFAULT_TURNAROUND_DAYS = 7;

/** YYYY-MM-DD, `days` after `from`, in India time. */
export function addDays(from: Date, days: number): string {
  const ist = new Date(from.getTime() + 5.5 * 3600_000 + days * 86_400_000);
  return ist.toISOString().slice(0, 10);
}

/** Today in India time, YYYY-MM-DD. */
export const todayIST = () => addDays(new Date(), 0);

/** Days a video is overdue (0 when not due yet, done, or no date). */
export function overdueDays(entry: Entry): number {
  const due = entry.journey.videoDueDate;
  const waiting = owesVideo(entry.deliverables);
  if (!due || !waiting || entry.decision !== 'accepted' || entry.journey.completedAt) return 0;
  const diff = Math.floor((Date.parse(todayIST()) - Date.parse(due)) / 86_400_000);
  return Math.max(0, diff);
}

export type CampaignPhase = 'request' | 'declined' | 'setup' | 'running' | 'finished';

export const PHASE_LABEL: Record<CampaignPhase, string> = {
  request: 'New request',
  declined: 'Declined',
  setup: 'Setting up',
  running: 'Running',
  finished: 'Finished',
};

/**
 * Where a campaign is, in the words the team uses: a brand's new request,
 * setting up (no creator confirmed yet), running, or finished (everyone
 * confirmed has been paid). Whether it's also open in Find work is shown
 * on its own, since a running campaign can be open or not.
 */
export function campaignPhase(
  brief: { origin: string; review_status: string },
  counts: { accepted: number; paid: number }
): CampaignPhase {
  if (brief.origin === 'brand' && brief.review_status === 'pending') return 'request';
  if (brief.origin === 'brand' && brief.review_status === 'declined') return 'declined';
  if (counts.accepted === 0) return 'setup';
  return counts.paid >= counts.accepted ? 'finished' : 'running';
}

/** Whether taking this creator off a brief would lose anything BCN has
 *  done with them there (agreement, shipping, script, video, payment). */
export function hasStarted(entry: Pick<ShortlistEntry, 'journey' | 'deliverables'>): boolean {
  const j = entry.journey;
  return Boolean(
    j.commercialsAgreedAt ||
      j.mouSentAt ||
      j.signedMouUploadedAt ||
      j.mouReceivedAt ||
      j.finalizedAt ||
      j.shippedAt ||
      j.deliveredAt ||
      j.completedAt ||
      j.paymentCompletedAt ||
      entry.deliverables.scripts.length > 0 ||
      entry.deliverables.videos.length > 0
  );
}
