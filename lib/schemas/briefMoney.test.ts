import { describe, expect, it } from 'vitest';
import { briefMoneySchema, planDateProblem } from './briefMoney';

const base = { videos: 2, contentFeePerVideo: 4000, adRightsMonths: '', adRightsFee: 0, postingFee: 0, maxPerCreator: '', finalDeliveryOn: '2027-06-01', approveCreators: false, approveScripts: false } as const;

describe('brief money form', () => {
  it('accepts content fee only', () => {
    expect(briefMoneySchema.safeParse(base).success).toBe(true);
  });
  it('needs at least one video and a content fee', () => {
    expect(briefMoneySchema.safeParse({ ...base, videos: 0 }).success).toBe(false);
    expect(briefMoneySchema.safeParse({ ...base, contentFeePerVideo: 0 }).success).toBe(false);
  });
  it('ad rights need a period of 1, 3, 6 or 12 months and an amount', () => {
    expect(briefMoneySchema.safeParse({ ...base, adRightsMonths: 2, adRightsFee: 500 }).success).toBe(false);
    expect(briefMoneySchema.safeParse({ ...base, adRightsMonths: 3, adRightsFee: 0 }).success).toBe(false);
    expect(briefMoneySchema.safeParse({ ...base, adRightsMonths: 3, adRightsFee: 2500 }).success).toBe(true);
  });
  it('refuses fractions, negatives and nonsense', () => {
    expect(briefMoneySchema.safeParse({ ...base, postingFee: -1 }).success).toBe(false);
    expect(briefMoneySchema.safeParse({ ...base, contentFeePerVideo: 99.5 }).success).toBe(false);
    expect(briefMoneySchema.safeParse({ ...base, maxPerCreator: 0 }).success).toBe(false);
  });
  it('needs a real final delivery date', () => {
    expect(briefMoneySchema.safeParse({ ...base, finalDeliveryOn: 'soon' }).success).toBe(false);
  });
  it('a date too close for the agreement step is refused, an unchanged one is not', () => {
    const soon = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    expect(planDateProblem(soon, null)).not.toBeNull();
    expect(planDateProblem(soon, soon)).toBeNull();
    const later = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
    expect(planDateProblem(later, null)).toBeNull();
  });
});
