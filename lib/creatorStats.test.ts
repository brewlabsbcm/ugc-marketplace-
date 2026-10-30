import { describe, expect, it } from 'vitest';
import { creatorStats, type CampaignRecord } from './creatorStats';

const rec = (over: Partial<CampaignRecord>): CampaignRecord => ({
  completedAt: null,
  paymentCompletedAt: null,
  videoDueDate: null,
  videoSubmittedAt: null,
  pay: null,
  ...over,
});

describe('creatorStats', () => {
  it('counts campaigns and completions', () => {
    const s = creatorStats([rec({ completedAt: '2026-10-01' }), rec({})]);
    expect(s.campaigns).toBe(2);
    expect(s.completed).toBe(1);
  });

  it('measures on-time videos against their due dates, same day counts', () => {
    const s = creatorStats([
      rec({ videoDueDate: '2026-10-10', videoSubmittedAt: '2026-10-10T18:00:00Z' }),
      rec({ videoDueDate: '2026-10-10', videoSubmittedAt: '2026-10-12T09:00:00Z' }),
      rec({ videoSubmittedAt: '2026-10-01T09:00:00Z' }),
    ]);
    expect(s.onTimeRate).toBe(0.5);
  });

  it('has no on-time rate until a dated video exists', () => {
    expect(creatorStats([rec({ videoDueDate: '2026-10-10' })]).onTimeRate).toBeNull();
  });

  it('splits earnings into paid and owed', () => {
    const s = creatorStats([
      rec({ completedAt: 'x', paymentCompletedAt: 'y', pay: 8000 }),
      rec({ completedAt: 'x', pay: 4000 }),
      rec({ pay: 9000 }),
    ]);
    expect(s.paid).toBe(8000);
    expect(s.owed).toBe(4000);
  });
});

