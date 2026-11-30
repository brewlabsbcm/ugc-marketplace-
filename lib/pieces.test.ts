import { describe, expect, it } from 'vitest';
import { invoiceLines } from './invoiceLines';
import { briefWork, dealWork, paidWork, pieceName, workSlots, workSum, workText, workTotal } from './pieces';
import { groupDeliverables, pieceLabel, pieceSlots, videoSummary } from './journeyStage';
import { briefDateProblem } from './dates';
import { offerLineSchema } from './schemas/campaign';
import type { Deal, Deliverable } from './types';

const deal = (over: Partial<Deal>) => ({ videos: 2, rate_per_video: 5000, statics: 0, rate_per_static: null, ...over }) as Deal;
const sent = (slot: number, status: Deliverable['status'] = 'approved') => ({ id: String(slot), type: 'video', slot, status }) as Deliverable;

describe('what a creator makes', () => {
  it('says it in words', () => {
    expect(workText({ videos: 2, statics: 0 })).toBe('2 videos');
    expect(workText({ videos: 1, statics: 1 })).toBe('1 video and 1 static');
    expect(workText({ videos: 0, statics: 3 })).toBe('3 statics');
  });

  it('gives each piece its own slot and name', () => {
    expect(workSlots({ videos: 2, statics: 2 })).toEqual([1, 2, 21, 22]);
    expect(pieceName(1, { videos: 1, statics: 2 })).toBe('Video');
    expect(pieceName(22, { videos: 1, statics: 2 })).toBe('Static 2');
    expect(pieceName(21, { videos: 2, statics: 1 })).toBe('Static');
  });

  it('is the deal when there is one, the brief otherwise', () => {
    expect(dealWork({ videos: 3, statics: 1 }, { videos_needed: 2, statics_needed: null })).toEqual({ videos: 3, statics: 1 });
    expect(dealWork(null, { videos_needed: 2, statics_needed: 1 })).toEqual({ videos: 2, statics: 1 });
    expect(briefWork({ videos_needed: null, statics_needed: 4 })).toEqual({ videos: 0, statics: 4 });
    expect(briefWork({ videos_needed: null })).toEqual({ videos: 1, statics: 0 });
  });

  it('adds up', () => {
    const w = paidWork(deal({ statics: 2, rate_per_static: 800 }));
    expect(workTotal(w)).toBe(11600);
    expect(workSum(w)).toBe('2 videos × ₹5,000 + 2 statics × ₹800');
  });

  it('invoices each kind on its own line, for the same total', () => {
    const lines = invoiceLines(deal({ statics: 2, rate_per_static: 800 }), { id: 'b', title: 'Gym hoodies', content_format: ['reel', 'static_post'] });
    expect(lines.map((l) => [l.format, l.videos, l.amount])).toEqual([['reel', 2, 10000], ['static_post', 2, 1600]]);
    expect(lines.reduce((s, l) => s + l.amount, 0)).toBe(11600);
    expect(invoiceLines(deal({ videos: 0, rate_per_video: 0, statics: 1, rate_per_static: 900 }), { id: 'b', title: 'x', content_format: null })).toHaveLength(1);
  });
});

describe('upload boxes', () => {
  it('follow the deal, so a third video on a two-video brief has a box', () => {
    const d = groupDeliverables([sent(1)], dealWork({ videos: 3, statics: 0 }, { videos_needed: 2 }));
    expect(pieceSlots(d)).toEqual([1, 2, 3]);
    expect(videoSummary(d)).toMatchObject({ expected: 3, approved: 1, allApproved: false });
  });

  it('are not all approved until the statics are', () => {
    const work = { videos: 1, statics: 1 };
    expect(videoSummary(groupDeliverables([sent(1)], work)).allApproved).toBe(false);
    expect(videoSummary(groupDeliverables([sent(1), sent(21)], work)).allApproved).toBe(true);
  });

  it('can be statics only', () => {
    const d = groupDeliverables([], { videos: 0, statics: 2 });
    expect(pieceSlots(d)).toEqual([21, 22]);
    expect(pieceLabel(d, 22)).toBe('Static 2');
  });
});

describe('an offer line', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const ok = (o: object) => offerLineSchema.safeParse({ creatorId: id, ...o }).success;
  it('needs a fee for each kind it asks for, and something to make', () => {
    expect(ok({ videos: 1, feePerVideo: 5000 })).toBe(true);
    expect(ok({ videos: 0, statics: 2, feePerStatic: '800' })).toBe(true);
    expect(ok({ videos: 1, feePerVideo: 5000, statics: 1, feePerStatic: 0 })).toBe(false);
    expect(ok({ videos: 0, statics: 0 })).toBe(false);
    expect(ok({ videos: 1, feePerVideo: '5k' })).toBe(false);
    expect(ok({ videos: 1.5, feePerVideo: 5000 })).toBe(false);
  });
});

describe('a brief inside its campaign', () => {
  const campaign = { due_on: '2026-12-01', starts_on: '2026-11-20' };
  it('is due on or before the campaign, and after it starts', () => {
    expect(briefDateProblem('2026-12-03', campaign)).toMatch(/due on 1 Dec 2026/);
    expect(briefDateProblem('2026-12-01', campaign)).toBeNull();
    expect(briefDateProblem('2026-11-10', campaign)).toMatch(/starts on 20 Nov 2026/);
    expect(briefDateProblem('2026-12-03', { due_on: null, starts_on: null })).toBeNull();
    expect(briefDateProblem('', campaign)).toBeNull();
  });
});
