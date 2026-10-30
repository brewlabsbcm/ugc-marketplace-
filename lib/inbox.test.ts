import { describe, expect, it } from 'vitest';
import { ageLabel, rankInbox, type InboxItem } from './inbox';

const NOW = new Date('2026-10-30T12:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

const item = (over: Partial<InboxItem>): InboxItem => ({
  key: over.key ?? 'k',
  kind: 'request',
  title: 't',
  detail: null,
  brandName: 'b',
  briefTitle: 'bt',
  briefId: 'x',
  brandId: 'y',
  href: '/',
  since: daysAgo(0),
  ...over,
});

describe('rankInbox', () => {
  it('counts age in whole days', () => {
    const [ranked] = rankInbox([item({ since: daysAgo(3) })], NOW);
    expect(ranked.ageDays).toBe(3);
  });

  it('is overdue once past the grace period for its kind', () => {
    // A brand request gets 2 days.
    expect(rankInbox([item({ kind: 'request', since: daysAgo(1) })], NOW)[0].overdueDays).toBe(0);
    expect(rankInbox([item({ kind: 'request', since: daysAgo(4) })], NOW)[0].overdueDays).toBe(2);
    // Payment gets 15.
    expect(rankInbox([item({ kind: 'pay', since: daysAgo(10) })], NOW)[0].overdueDays).toBe(0);
  });

  it('uses an explicit due date when there is one', () => {
    const [ranked] = rankInbox([item({ kind: 'chase_video', since: daysAgo(20), dueAt: daysAgo(3) })], NOW);
    expect(ranked.overdueDays).toBe(3);
  });

  it('puts the most overdue first, then the longest waiting', () => {
    const ranked = rankInbox(
      [
        item({ key: 'fresh', kind: 'pay', since: daysAgo(1) }),
        item({ key: 'old-not-due', kind: 'pay', since: daysAgo(9) }),
        item({ key: 'a-bit-late', kind: 'request', since: daysAgo(3) }),
        item({ key: 'very-late', kind: 'video_review', since: daysAgo(8) }),
      ],
      NOW
    );
    expect(ranked.map((r) => r.key)).toEqual(['very-late', 'a-bit-late', 'old-not-due', 'fresh']);
  });
});

describe('ageLabel', () => {
  it('reads naturally', () => {
    expect(ageLabel(0)).toBe('Today');
    expect(ageLabel(1)).toBe('1 day');
    expect(ageLabel(6)).toBe('6 days');
  });
});
