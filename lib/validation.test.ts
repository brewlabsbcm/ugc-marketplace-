import { describe, expect, it } from 'vitest';
import { deadlineProblem, isRealDate, todayIST } from './dates';
import { toRupees } from './schemas/money';
import { campaignSchema, paymentSchema, suggestFeeSchema } from './schemas/campaign';
import { briefDetailsSchema } from './schemas/brief';

const brandId = '11111111-1111-4111-8111-111111111111';
const plusDays = (n: number) => {
  const d = new Date(`${todayIST()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

describe('rupees typed into a form', () => {
  it('reads the usual ways people type an amount', () => {
    for (const [typed, value] of [['50000', 50000], ['50,000', 50000], ['1,50,000', 150000], ['₹ 50,000', 50000], ['₹50,000.00', 50000], [' 7000 ', 7000]] as const) {
      expect(toRupees(typed)).toBe(value);
    }
  });
  it('refuses text, minus signs, two decimal points and fractions of a rupee instead of guessing', () => {
    for (const typed of ['dscsc', 'abc12', '12abc', '-5', '5.5.5', '50,000.75', '1e6', '', ' ', '₹', '50,', ',50', '₹₹5']) {
      expect(toRupees(typed)).toBeNaN();
    }
  });
});

describe('the campaign form', () => {
  const base = { brandId, name: 'Winter glow' };
  it('refuses a budget that is not a number (the bug: "dscsc" was accepted)', () => {
    const r = campaignSchema.safeParse({ ...base, budget: 'dscsc' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toMatch(/must be a number/);
  });
  it('accepts a number, or no budget at all', () => {
    expect(campaignSchema.parse({ ...base, budget: '₹50,000' }).budget).toBe(50000);
    expect(campaignSchema.parse({ ...base, budget: '' }).budget).toBeNull();
  });
  it('treats a blank start or due date as not set, not as an empty string the database would refuse', () => {
    const r = campaignSchema.parse({ ...base, startsOn: '', dueOn: '', budget: '' });
    expect(r.startsOn).toBeUndefined();
    expect(r.dueOn).toBeUndefined();
  });
  it('refuses a due date before the start date, and dates that do not exist', () => {
    expect(campaignSchema.safeParse({ ...base, startsOn: '2026-12-10', dueOn: '2026-12-01' }).success).toBe(false);
    expect(campaignSchema.safeParse({ ...base, dueOn: '2026-02-31' }).success).toBe(false);
    expect(campaignSchema.safeParse({ ...base, dueOn: 'tomorrow' }).success).toBe(false);
    expect(campaignSchema.safeParse({ ...base, startsOn: '2026-12-01', dueOn: '2026-12-10' }).success).toBe(true);
  });
});

describe('dates', () => {
  it('knows real dates from impossible ones', () => {
    expect(isRealDate('2026-11-16')).toBe(true);
    expect(isRealDate('2026-02-31')).toBe(false);
    expect(isRealDate('2026-13-01')).toBe(false);
    expect(isRealDate('16-11-2026')).toBe(false);
    expect(isRealDate('')).toBe(false);
  });
  it('refuses a "needed by" date in the past, today or later is fine', () => {
    expect(deadlineProblem(plusDays(-1), 'Videos needed by')).toMatch(/can’t be in the past/);
    expect(deadlineProblem(todayIST(), 'Videos needed by')).toBeNull();
    expect(deadlineProblem(plusDays(30), 'Videos needed by')).toBeNull();
    expect(deadlineProblem('', 'Videos needed by')).toBeNull();
    expect(deadlineProblem('2026-02-31', 'Videos needed by')).toMatch(/real date/);
  });
  it('lets an old date stand when it is the one the record already had', () => {
    expect(deadlineProblem(plusDays(-10), 'Videos needed by', plusDays(-10))).toBeNull();
    expect(deadlineProblem(plusDays(-10), 'Videos needed by', plusDays(5))).toMatch(/past/);
  });
});

describe('a brief form', () => {
  it('refuses a deadline that is not a date', () => {
    expect(briefDetailsSchema.safeParse({ deadline: 'next week' }).success).toBe(false);
    expect(briefDetailsSchema.safeParse({ deadline: '2026-12-20' }).success).toBe(true);
    expect(briefDetailsSchema.safeParse({ deadline: '' }).success).toBe(true);
  });
});

describe('payments and fees', () => {
  it('a payment can not be dated in the future', () => {
    const invoiceId = '22222222-2222-4222-8222-222222222222';
    expect(paymentSchema.safeParse({ invoiceId, paidOn: plusDays(2), reference: '1234567890' }).success).toBe(false);
    expect(paymentSchema.safeParse({ invoiceId, paidOn: todayIST(), reference: '1234567890' }).success).toBe(true);
  });
  it('a fee suggestion is a number', () => {
    const briefId = '33333333-3333-4333-8333-333333333333';
    expect(suggestFeeSchema.safeParse({ briefId, feePerVideo: 'lots', reason: 'I shoot in two places' }).success).toBe(false);
    expect(suggestFeeSchema.safeParse({ briefId, feePerVideo: '8,500', reason: 'I shoot in two places' }).success).toBe(true);
  });
});
