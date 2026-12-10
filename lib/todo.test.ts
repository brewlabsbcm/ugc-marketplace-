import { describe, expect, it } from 'vitest';
import type { RankedInboxItem, InboxKind } from '@/lib/inbox';
import { buildTodo } from './todo';

const item = (over: Partial<RankedInboxItem> & { key: string; kind: InboxKind }): RankedInboxItem => ({
  title: 'x', detail: null, brandName: 'Brand', briefTitle: 'Brief', briefId: 'b1', brandId: 'br', href: '/x',
  since: '2026-12-01T00:00:00Z', ageDays: 3, overdueDays: 0, ...over,
});
const owners: Record<string, string | null> = { b1: 'me@x.test', b2: 'other@x.test', b3: null };
const ownerOf = (i: RankedInboxItem) => owners[i.briefId] ?? null;

const items = [
  item({ key: 'a', kind: 'video_review', briefId: 'b1' }),
  item({ key: 'b', kind: 'check_signed', briefId: 'b1', overdueDays: 2 }),
  item({ key: 'c', kind: 'video_review', briefId: 'b2' }),
  item({ key: 'd', kind: 'applicants', briefId: 'b3' }),
  item({ key: 'e', kind: 'chase_video', briefId: 'b1' }),
  item({ key: 'f', kind: 'invoice', briefId: 'b2' }),
  item({ key: 'g', kind: 'application', briefId: '' }),
];

describe('To-do for the signed-in person', () => {
  it('Executor: own campaigns only, grouped by what to do', () => {
    const t = buildTodo({ role: 'executor', email: 'me@x.test', items, ownerOf, transfers: [] });
    expect(t.decide.map((r) => r.key).sort()).toEqual(['a', 'g']);
    expect(t.overdue.map((r) => r.key)).toEqual(['b']);
    expect(t.waiting.map((r) => r.key)).toEqual(['e']);
  });
  it('Super Admin: own plus unowned, not someone else\'s', () => {
    const t = buildTodo({ role: 'super_admin', email: 'me@x.test', items, ownerOf, transfers: [] });
    const all = [...t.decide, ...t.overdue, ...t.waiting].map((r) => r.key).sort();
    expect(all).toEqual(['a', 'b', 'd', 'e', 'g']);
  });
  it('Finance + HR: payments and invoices only', () => {
    const t = buildTodo({ role: 'finance_hr', email: 'fin@x.test', items, ownerOf, transfers: [] });
    expect([...t.decide, ...t.overdue, ...t.waiting].map((r) => r.key)).toEqual(['f']);
  });
  it('counts only actionable rows, never the waiting group', () => {
    const t = buildTodo({ role: 'executor', email: 'me@x.test', items, ownerOf, transfers: [] });
    expect(t.count).toBe(3);
  });
  it('empty when nothing needs them', () => {
    const t = buildTodo({ role: 'executor', email: 'nobody@x.test', items: [], ownerOf, transfers: [] });
    expect(t.count).toBe(0);
    expect(t.decide.length + t.overdue.length + t.waiting.length).toBe(0);
  });
  it('a pending hand-over shows for both people, as decide for the receiver and waiting for the sender', () => {
    const tr = [{ id: 't1', campaignId: 'c1', campaignName: 'Winter', fromEmail: 'me@x.test', toEmail: 'you@x.test', since: '2026-12-08T00:00:00Z' }];
    const sender = buildTodo({ role: 'executor', email: 'me@x.test', items: [], ownerOf, transfers: tr, now: new Date('2026-12-09T00:00:00Z') });
    const receiver = buildTodo({ role: 'executor', email: 'you@x.test', items: [], ownerOf, transfers: tr, now: new Date('2026-12-09T00:00:00Z') });
    const other = buildTodo({ role: 'executor', email: 'else@x.test', items: [], ownerOf, transfers: tr });
    expect(sender.waiting.length).toBe(1);
    expect(sender.count).toBe(0);
    expect(receiver.decide.length).toBe(1);
    expect(receiver.count).toBe(1);
    expect(receiver.decide[0].transferId).toBe('t1');
    expect(other.decide.length + other.waiting.length).toBe(0);
  });
  it('overdue rows come first, most overdue first', () => {
    const t = buildTodo({ role: 'executor', email: 'me@x.test', items: [item({ key: 'o1', kind: 'video_review', overdueDays: 1 }), item({ key: 'o2', kind: 'video_review', overdueDays: 5 })], ownerOf, transfers: [] });
    expect(t.overdue.map((r) => r.key)).toEqual(['o2', 'o1']);
  });
  it('every row has one plain main button and never shows an internal kind', () => {
    const t = buildTodo({ role: 'super_admin', email: 'me@x.test', items, ownerOf, transfers: [] });
    for (const r of [...t.decide, ...t.overdue, ...t.waiting]) {
      expect(r.button.length).toBeGreaterThan(2);
      expect(Object.keys(r)).not.toContain('kind');
    }
  });
});
