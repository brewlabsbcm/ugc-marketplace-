import { describe, expect, it, vi } from 'vitest';
import { campaignStage } from './campaignStage';

vi.mock('server-only', () => ({}));
const { effectiveState } = await import('./data/campaigns');
const { suggestNumber } = await import('./data/creatorMoney');
import { answerCounterSchema, campaignSchema, invoiceNumberSchema, openToApplySchema, paymentSchema, sendOffersSchema, suggestFeeSchema } from './schemas/campaign';
import { invoiceDetailsSchema } from './schemas/payout';
import type { CampaignStats } from './types';

const stats = (s: Partial<CampaignStats>): CampaignStats => ({
  campaign_id: 'c',
  briefs: 1,
  videos_needed: 4,
  videos_placed: 4,
  videos_approved: 0,
  creators: 2,
  open_offers: 0,
  committed: 40000,
  creators_paid: 0,
  paid_amount: 0,
  ...s,
});

describe('campaignStage', () => {
  it('follows the four stages', () => {
    expect(campaignStage({ status: 'live' }, stats({ videos_placed: 2 }))).toBe('casting');
    expect(campaignStage({ status: 'live' }, stats({ open_offers: 1 }))).toBe('casting');
    expect(campaignStage({ status: 'live' }, stats({ videos_approved: 2 }))).toBe('production');
    expect(campaignStage({ status: 'live' }, stats({ videos_approved: 4 }))).toBe('payments');
  });
  it('keeps non-live statuses as they are', () => {
    expect(campaignStage({ status: 'requested' }, null)).toBe('requested');
    expect(campaignStage({ status: 'draft' }, null)).toBe('draft');
    expect(campaignStage({ status: 'completed' }, stats({}))).toBe('completed');
  });
});

describe('effectiveState', () => {
  const past = new Date(Date.now() - 60_000).toISOString();
  const future = new Date(Date.now() + 60_000).toISOString();
  it('expires an open offer after its deadline', () => {
    expect(effectiveState({ offer_state: 'offered', offer_expires_at: past })).toBe('expired');
    expect(effectiveState({ offer_state: 'countered', offer_expires_at: past })).toBe('expired');
    expect(effectiveState({ offer_state: 'offered', offer_expires_at: future })).toBe('offered');
  });
  it('never expires a settled deal', () => {
    expect(effectiveState({ offer_state: 'accepted', offer_expires_at: past })).toBe('accepted');
  });
});

describe('suggestNumber', () => {
  it('continues the creator’s own series', () => {
    expect(suggestNumber('Meher Arora', ['MA-014'])).toBe('MA-015');
    expect(suggestNumber('Meher Arora', ['TM/26-27/18'])).toBe('TM/26-27/19');
    expect(suggestNumber('Meher Arora', ['INV9'])).toBe('INV10');
  });
  it('starts from initials, ignoring carried-over numbers', () => {
    expect(suggestNumber('Meher Arora', [])).toBe('MA-001');
    expect(suggestNumber('Meher Arora', ['BEFORE-3F9A12'])).toBe('MA-001');
  });
});

describe('campaign schemas', () => {
  it('a campaign may have one budget for creators, and refuses anything that is not money', () => {
    const base = { brandId: '11111111-1111-4111-8111-111111111111', name: 'Winter glow' };
    expect(campaignSchema.parse({ ...base, budget: '₹1,50,000' }).budget).toBe(150000);
    expect(campaignSchema.parse({ ...base, budget: '' }).budget).toBeNull();
    expect(campaignSchema.parse(base).budget).toBeNull();
    expect(campaignSchema.safeParse({ ...base, budget: 'dscsc' }).success).toBe(false);
    expect(campaignSchema.safeParse({ ...base, budget: '0' }).success).toBe(false);
  });
  it('reads the fee to open a brief at, typed with commas and ₹, and refuses anything else', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    expect(openToApplySchema.parse({ briefId: id, budget: '₹7,500', negotiable: true }).budget).toBe(7500);
    expect(openToApplySchema.safeParse({ briefId: id, budget: 'dscsc', negotiable: true }).success).toBe(false);
    expect(openToApplySchema.safeParse({ briefId: id, budget: '0', negotiable: false }).success).toBe(false);
    expect(openToApplySchema.safeParse({ briefId: id, budget: '5000' }).success).toBe(false);
  });
  it('needs a fee and at least one video per offer', () => {
    const base = { briefId: '11111111-1111-4111-8111-111111111111' };
    expect(sendOffersSchema.safeParse({ ...base, offers: [] }).success).toBe(false);
    expect(sendOffersSchema.safeParse({ ...base, offers: [{ creatorId: '11111111-1111-4111-8111-111111111111', videos: 0, feePerVideo: 6000 }] }).success).toBe(false);
    expect(sendOffersSchema.safeParse({ ...base, offers: [{ creatorId: '11111111-1111-4111-8111-111111111111', videos: 2, feePerVideo: 0 }] }).success).toBe(false);
    const ok = sendOffersSchema.parse({ ...base, offers: [{ creatorId: '11111111-1111-4111-8111-111111111111', videos: '3', feePerVideo: '8000' }] });
    expect(ok.hours).toBe(48);
  });
  it('a suggested fee needs a reason', () => {
    expect(suggestFeeSchema.safeParse({ briefId: '11111111-1111-4111-8111-111111111111', feePerVideo: 7500, reason: 'more' }).success).toBe(false);
    expect(suggestFeeSchema.safeParse({ briefId: '11111111-1111-4111-8111-111111111111', feePerVideo: 7500, reason: 'Two looks means two shoot days.' }).success).toBe(true);
  });
  it('answers to a counter-offer', () => {
    expect(answerCounterSchema.parse({ kind: 'counter', feePerVideo: '7,000' })).toMatchObject({ feePerVideo: 7000, final: false });
    expect(answerCounterSchema.safeParse({ kind: 'counter', feePerVideo: 0 }).success).toBe(false);
    expect(answerCounterSchema.safeParse({ kind: 'keep' }).success).toBe(true);
  });
  it('invoice numbers and UTRs', () => {
    expect(invoiceNumberSchema.safeParse('MA/26-27/018').success).toBe(true);
    expect(invoiceNumberSchema.safeParse('MA 18; drop').success).toBe(false);
    expect(paymentSchema.safeParse({ invoiceId: '11111111-1111-4111-8111-111111111111', paidOn: '2026-11-14', reference: '3341 0912 7781' }).success).toBe(true);
    expect(paymentSchema.safeParse({ invoiceId: '11111111-1111-4111-8111-111111111111', paidOn: '14/11/2026', reference: '3341' }).success).toBe(false);
  });
  it('GST needs a valid GSTIN only when registered', () => {
    const base = { legalName: 'Meher Arora', line1: 'Flat 302, Road 12', city: 'Hyderabad', state: 'Telangana', pincode: '500034' };
    expect(invoiceDetailsSchema.safeParse({ ...base, gstRegistered: false }).success).toBe(true);
    expect(invoiceDetailsSchema.safeParse({ ...base, gstRegistered: true, gstin: 'nope' }).success).toBe(false);
    expect(invoiceDetailsSchema.safeParse({ ...base, gstRegistered: true, gstin: '27AAWFB6934C1Z6' }).success).toBe(true);
    expect(invoiceDetailsSchema.safeParse({ ...base, gstRegistered: false, pincode: '012345' }).success).toBe(false);
  });
});

describe('periodRange', async () => {
  const { periodRange } = await import('./data/payments');
  const nov14 = new Date('2026-11-14T06:00:00Z');
  const feb2 = new Date('2027-02-02T06:00:00Z');
  it('months, quarters and the financial year, in India', () => {
    expect(periodRange('this_month', undefined, undefined, nov14)).toEqual({ from: '2026-11-01', to: '2026-12-01' });
    expect(periodRange('last_month', undefined, undefined, nov14)).toEqual({ from: '2026-10-01', to: '2026-11-01' });
    expect(periodRange('quarter', undefined, undefined, nov14)).toEqual({ from: '2026-10-01', to: '2027-01-01' });
    expect(periodRange('quarter', undefined, undefined, feb2)).toEqual({ from: '2027-01-01', to: '2027-04-01' });
    expect(periodRange('fy', undefined, undefined, nov14)).toEqual({ from: '2026-04-01', to: '2027-04-01' });
    expect(periodRange('fy', undefined, undefined, feb2)).toEqual({ from: '2026-04-01', to: '2027-04-01' });
    expect(periodRange('custom', '2026-05-01', 'bad', nov14)).toEqual({ from: '2026-05-01', to: null });
    expect(periodRange('all')).toEqual({ from: null, to: null });
  });
});
