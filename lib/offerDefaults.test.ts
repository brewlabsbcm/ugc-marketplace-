import { describe, expect, it } from 'vitest';
import { offerDefaults } from '@/lib/offerDefaults';
import { workTotal } from '@/lib/pieces';

const money = { content_fee_per_video: 4000, ad_rights_months: 3, ad_rights_fee: 1000, posting_fee: 500 };
const total = (d: ReturnType<typeof offerDefaults>, videos: number, statics = 0) => workTotal({ videos, statics, ...d });

describe('offerDefaults', () => {
  it('uses the brief lines as they are', () => {
    const d = offerDefaults({ total: null, work: { videos: 2, statics: 0 }, money });
    expect(d).toMatchObject({ feePerVideo: 4000, adRightsMonths: 3, adRightsFee: 1000, postingFee: 500 });
    expect(total(d, 2)).toBe(9500);
  });
  it('adds up to a total that does not divide', () => {
    const d = offerDefaults({ total: 9500, work: { videos: 3, statics: 0 }, money });
    expect(total(d, 3)).toBe(9500);
    expect(d.feePerVideo).toBe(2666);
    expect(d.postingFee).toBe(502);
  });
  it('splits a plain total with no lines', () => {
    expect(total(offerDefaults({ total: 8000, work: { videos: 2, statics: 0 }, money: null }), 2)).toBe(8000);
  });
  it('drops the extra lines when the total cannot hold them', () => {
    const d = offerDefaults({ total: 1200, work: { videos: 1, statics: 0 }, money });
    expect(d).toMatchObject({ feePerVideo: 1200, adRightsFee: 0, postingFee: 0, adRightsMonths: null });
  });
});
