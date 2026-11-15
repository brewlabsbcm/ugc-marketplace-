import { describe, expect, it } from 'vitest';
import { groupVideos, type VideoRow } from './videoGroups';

const row = (o: Partial<VideoRow> & { id: string }): VideoRow => ({
  briefId: 'b1',
  briefTitle: 'First 5K',
  campaignId: 'c1',
  campaignName: 'Run club',
  brandId: 'br1',
  brandName: 'Vayu',
  creatorName: 'Meher',
  link: 'https://example.com/v',
  slot: 1,
  approvedAt: '2026-11-10T00:00:00Z',
  ...o,
});

describe('groupVideos', () => {
  it('groups brand, then campaign, then brief, and counts at each level', () => {
    const out = groupVideos([
      row({ id: 'v1' }),
      row({ id: 'v2', creatorName: 'Rohan' }),
      row({ id: 'v3', briefId: 'b2', briefTitle: 'Gym bag' }),
      row({ id: 'v4', campaignId: 'c2', campaignName: 'Winter', briefId: 'b3', briefTitle: 'Try-on' }),
      row({ id: 'v5', brandId: 'br2', brandName: 'Kora', campaignId: 'c9', campaignName: 'Glow', briefId: 'b9', briefTitle: 'Serum' }),
    ]);
    expect(out.map((b) => [b.brandName, b.count])).toEqual([['Kora', 1], ['Vayu', 4]]);
    const vayu = out[1];
    expect(vayu.campaigns.map((c) => [c.campaignName, c.count])).toEqual(expect.arrayContaining([['Run club', 3], ['Winter', 1]]));
    const run = vayu.campaigns.find((c) => c.campaignId === 'c1')!;
    expect(run.briefs.map((b) => [b.briefTitle, b.videos.length])).toEqual([['First 5K', 2], ['Gym bag', 1]]);
  });

  it('puts the campaign with the newest approval first, and the newest video first in a brief', () => {
    const out = groupVideos([
      row({ id: 'old', campaignId: 'c1', campaignName: 'Older', approvedAt: '2026-09-01T00:00:00Z', briefId: 'b1' }),
      row({ id: 'new', campaignId: 'c2', campaignName: 'Newer', approvedAt: '2026-11-12T00:00:00Z', briefId: 'b2' }),
      row({ id: 'a', briefId: 'b3', approvedAt: '2026-11-01T00:00:00Z' }),
      row({ id: 'b', briefId: 'b3', approvedAt: '2026-11-05T00:00:00Z' }),
    ]);
    const campaigns = out[0].campaigns;
    expect(campaigns.map((c) => c.campaignId)).toEqual(['c2', 'c1']);
    expect(campaigns.find((c) => c.campaignId === 'c1')!.briefs.find((b) => b.briefId === 'b3')!.videos.map((v) => v.id)).toEqual(['b', 'a']);
  });

  it('is empty for no videos', () => {
    expect(groupVideos([])).toEqual([]);
  });
});
