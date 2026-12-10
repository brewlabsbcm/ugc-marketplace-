import { describe, expect, it } from 'vitest';
import type { CreatorJourney, CreatorDeliverables } from '@/lib/journeyStage';
import type { BriefApproval, BriefDecision, Deliverable } from '@/lib/types';
import {
  addDays,
  campaignPhase,
  EMPTY_TRACKING,
  overdueDays,
  payFor,
  productCost,
  todayIST,
  trackerStage,
  type TrackerFields,
} from './tracker';

const journey = (overrides: Partial<CreatorJourney> = {}): CreatorJourney => ({
  commercialRate: null,
  commercialNotes: null,
  commercialsAgreedAt: null,
  mouLink: null,
  mouHasFile: false,
  mouSentAt: null,
  signedMouUploadedAt: null,
  hasSignedMou: false,
  signedMouLink: null,
  signedMouFeedback: null,
  mouReceivedAt: null,
  finalizedAt: null,
  shippingStatus: 'not_shipped',
  shippingTracking: null,
  shippedAt: null,
  deliveredAt: null,
  completedAt: null,
  paymentCompletedAt: null,
  videoDueDate: null,
  ...overrides,
});

const video = (status: Deliverable['status'], submitted_at = '2026-10-10T10:00:00Z', slot = 1) =>
  ({ status, submitted_at, slot, type: 'video', content: 'https://drive.google.com/x' }) as Deliverable;
const script = { status: 'approved', type: 'script', slot: 1, content: 'https://docs.google.com/x' } as Deliverable;
const approval = (status: BriefApproval['status'], created_at: string, stage_label = 'Video') =>
  ({ stage_label, status, created_at }) as BriefApproval;

const entry = (
  over: {
    decision?: BriefDecision;
    journey?: Partial<CreatorJourney>;
    /** One script and one video, or `videos` and how many are expected. */
    deliverables?: { script?: Deliverable; video?: Deliverable; videos?: Deliverable[]; videosExpected?: number };
    approvals?: BriefApproval[];
    tracking?: Partial<TrackerFields> | null;
  } = {}
) => ({
  decision: over.decision ?? 'accepted',
  journey: journey(over.journey),
  deliverables: {
    scripts: over.deliverables?.script ? [over.deliverables.script] : [],
    videos: over.deliverables?.videos ?? (over.deliverables?.video ? [over.deliverables.video] : []),
    videosExpected: over.deliverables?.videosExpected ?? 1,
  } satisfies CreatorDeliverables,
  approvals: over.approvals ?? [],
  tracking: over.tracking === null ? null : { ...EMPTY_TRACKING, ...over.tracking },
});

const signedUp = { commercialsAgreedAt: '2026-10-01', mouSentAt: '2026-10-01', mouReceivedAt: '2026-10-02' };

describe('trackerStage', () => {
  it('asks BCN to confirm a creator who is only lined up', () => {
    expect(trackerStage(entry({ decision: 'pending' }), true)).toMatchObject({ key: 'confirm', who: 'bcn', next: 'confirm' });
  });

  it('puts a dropped creator out of the way', () => {
    expect(trackerStage(entry({ decision: 'rejected' }), true)).toMatchObject({ key: 'dropped', who: 'out', next: null });
  });

  it('walks the agreement: send, wait, check (no rate to agree)', () => {
    expect(trackerStage(entry(), true)).toMatchObject({ key: 'agreement', next: 'agreement' });
    expect(trackerStage(entry({ journey: { commercialsAgreedAt: 'x', mouSentAt: 'x' } }), true)).toMatchObject({
      key: 'agreement_wait',
      who: 'creator',
    });
    expect(
      trackerStage(entry({ journey: { commercialsAgreedAt: 'x', mouSentAt: 'x', signedMouUploadedAt: 'x' } }), true)
    ).toMatchObject({ key: 'agreement_check', who: 'bcn' });
  });

  it('ships the product before the script, and skips shipping when there is no product', () => {
    expect(trackerStage(entry({ journey: signedUp }), true)).toMatchObject({ key: 'ship', next: 'ship' });
    expect(trackerStage(entry({ journey: signedUp }), false)).toMatchObject({ key: 'script', next: 'script' });
    expect(trackerStage(entry({ journey: { ...signedUp, shippingStatus: 'delivered' } }), true).key).toBe('script');
  });

  it('shows the product on its way, with marking it delivered as the next step', () => {
    const e = entry({ journey: { ...signedUp, shippingStatus: 'shipped' }, deliverables: { script } });
    expect(trackerStage(e, true)).toMatchObject({ key: 'transit', who: 'creator', next: 'delivered' });
  });

  it('is with the creator while they shoot', () => {
    const e = entry({ journey: { ...signedUp, shippingStatus: 'delivered' }, deliverables: { script } });
    expect(trackerStage(e, true)).toMatchObject({ key: 'shooting', who: 'creator', next: null });
  });

  it('follows the video through review, the brand and a reshoot', () => {
    const base = { journey: { ...signedUp, shippingStatus: 'delivered' as const }, deliverables: { script, video: video('pending_admin') } };
    expect(trackerStage(entry(base), true)).toMatchObject({ key: 'review', who: 'bcn' });
    expect(trackerStage(entry({ ...base, approvals: [approval('pending', '2026-10-11T00:00:00Z')] }), true)).toMatchObject({
      key: 'brand',
      who: 'brand',
    });
    expect(
      trackerStage(entry({ ...base, approvals: [approval('changes_requested', '2026-10-11T00:00:00Z')] }), true)
    ).toMatchObject({ key: 'brand_changes', who: 'bcn', next: 'brand_changes' });
    expect(trackerStage(entry({ ...base, deliverables: { script, video: video('rejected') } }), true)).toMatchObject({
      key: 'reshoot',
      who: 'creator',
    });
  });

  it('waits on the brand once BCN approves, and hands their changes back to BCN', () => {
    const sent = { journey: signedUp, deliverables: { script, video: video('pending_brand') } };
    expect(trackerStage(entry({ ...sent, approvals: [approval('pending', '2026-10-11T00:00:00Z')] }), false)).toMatchObject({
      key: 'brand',
      who: 'brand',
    });
    expect(trackerStage(entry(sent), false).key).toBe('brand');
    expect(
      trackerStage(entry({ ...sent, approvals: [approval('changes_requested', '2026-10-11T00:00:00Z')] }), false)
    ).toMatchObject({ key: 'brand_changes', who: 'bcn' });
  });

  it("ignores the brand's answer on an older version of the video", () => {
    const e = entry({
      journey: signedUp,
      deliverables: { script, video: video('pending_admin', '2026-10-12T00:00:00Z') },
      approvals: [approval('changes_requested', '2026-10-11T00:00:00Z')],
    });
    expect(trackerStage(e, false).key).toBe('review');
  });

  it('ends with done, pay, paid', () => {
    const base = { journey: signedUp, deliverables: { script, video: video('approved') } };
    expect(trackerStage(entry(base), false)).toMatchObject({ key: 'approved', next: 'complete' });
    expect(trackerStage(entry({ ...base, journey: { ...signedUp, completedAt: 'x' } }), false)).toMatchObject({
      key: 'pay',
      next: 'pay',
    });
    expect(
      trackerStage(entry({ ...base, journey: { ...signedUp, completedAt: 'x', paymentCompletedAt: 'x' } }), false)
    ).toMatchObject({ key: 'paid', who: 'done' });
  });

  it('flags steps skipped outside the platform without blocking (imported campaigns)', () => {
    const imported = entry({
      journey: { commercialsAgreedAt: 'x', finalizedAt: 'x', shippingStatus: 'delivered', completedAt: 'x' },
      deliverables: { script, video: video('approved') },
    });
    expect(trackerStage(imported, true)).toMatchObject({ key: 'pay', warnings: [] });
    const noRate = entry({ journey: { shippingStatus: 'delivered' }, deliverables: { script }, tracking: null });
    expect(trackerStage(noRate, true).warnings).toEqual(['Agreement not signed']);
  });
});

describe('two videos per creator', () => {
  const two = (videos: Deliverable[], approvals: BriefApproval[] = []) =>
    entry({ journey: signedUp, deliverables: { script, videos, videosExpected: 2 }, approvals });

  it('keeps the creator shooting until both are in', () => {
    expect(trackerStage(two([video('approved')]), false)).toMatchObject({ key: 'shooting', who: 'creator' });
    expect(trackerStage(two([video('approved')]), false).label).toBe('1 of 2 videos approved, shooting the rest');
    expect(trackerStage(two([video('approved'), video('approved', undefined, 2)]), false)).toMatchObject({
      key: 'approved',
      label: 'All videos approved',
      next: 'complete',
    });
  });

  it('names the video that needs BCN or the brand', () => {
    expect(trackerStage(two([video('approved'), video('pending_admin', undefined, 2)]), false).label).toBe('Review Video 2');
    const sent = two([video('pending_admin', undefined, 2)], [approval('pending', '2026-10-11T00:00:00Z', 'Video 2')]);
    expect(trackerStage(sent, false)).toMatchObject({ key: 'brand', who: 'brand', label: 'Video 2 with brand for approval' });
    expect(trackerStage(two([video('rejected', undefined, 2), video('approved')]), false).label).toBe('Changes asked on Video 2');
  });

  it("reads an old 'Video' approval as Video 1's only", () => {
    const e = two([video('pending_admin', undefined, 2)], [approval('pending', '2026-10-11T00:00:00Z')]);
    expect(trackerStage(e, false).key).toBe('review');
  });

  it('counts a video as owed until both are sent', () => {
    const due = addDays(new Date(), -2);
    const e = entry({ journey: { ...signedUp, videoDueDate: due }, deliverables: { script, videos: [video('pending_admin')], videosExpected: 2 } });
    expect(overdueDays(e)).toBe(2);
  });
});

describe('money', () => {
  it('adds up the product MRPs', () => {
    const products = [
      { name: 'Kaftan', mrp: 4499, size: 'XS', link: null },
      { name: 'Dress', mrp: 2899, size: 'S', link: null },
      { name: 'Gift', mrp: null, size: null, link: null },
    ];
    expect(productCost({ ...EMPTY_TRACKING, products })).toBe(7398);
    expect(productCost(EMPTY_TRACKING)).toBeNull();
  });
});

describe('dates', () => {
  it('counts days late only while the video is still owed', () => {
    const due = addDays(new Date(), -3);
    expect(overdueDays(entry({ journey: { videoDueDate: due } }))).toBe(3);
    expect(overdueDays(entry({ journey: { videoDueDate: due }, deliverables: { video: video('pending_admin') } }))).toBe(0);
    expect(overdueDays(entry({ journey: { videoDueDate: due }, deliverables: { video: video('rejected') } }))).toBe(3);
    expect(overdueDays(entry({ journey: { videoDueDate: todayIST() } }))).toBe(0);
  });
});

describe('campaignPhase', () => {
  it('names where a campaign is', () => {
    expect(campaignPhase({ origin: 'brand', review_status: 'pending' }, { accepted: 0, paid: 0 })).toBe('request');
    expect(campaignPhase({ origin: 'admin', review_status: 'approved' }, { accepted: 0, paid: 0 })).toBe('setup');
    expect(campaignPhase({ origin: 'admin', review_status: 'approved' }, { accepted: 12, paid: 3 })).toBe('running');
    expect(campaignPhase({ origin: 'admin', review_status: 'approved' }, { accepted: 12, paid: 12 })).toBe('finished');
  });
});

describe('payFor', () => {
  it("pays the brief's creator pay, unless a total was recorded before it", () => {
    const j = (commercialRate: string | null) => ({ journey: { commercialRate } });
    expect(payFor(j(null), 8000)).toBe(8000);
    expect(payFor(j(null), null)).toBeNull();
    expect(payFor(j('6000'), 8000)).toBe(6000);
    expect(payFor(j('₹6,000'), null)).toBe(6000);
    expect(payFor(j('6k plus a reel'), 8000)).toBe(8000);
    const deal = (state: string, fee: number | null) => ({ journey: { commercialRate: null }, tracking: { turnaroundDays: null, products: [], invoiceLink: null, invoiceReceivedAt: null, productReturnedAt: null, note: null, dealVideos: 3, dealFee: fee, dealState: state } });
    expect(payFor(deal('accepted', 4000), 8000)).toBe(12000);
    expect(payFor(deal('accepted', null), 8000)).toBeNull();
  });
});
