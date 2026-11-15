/**
 * The consolidated list of final videos: brand, then campaign, then brief,
 * then each video's link. Pure, so it's the same for BCN, a brand and a
 * creator (a brand drops the brand level, a creator sees only their own).
 */

export interface VideoRow {
  id: string;
  briefId: string;
  briefTitle: string;
  campaignId: string;
  campaignName: string;
  brandId: string;
  brandName: string;
  creatorName: string;
  link: string;
  /** Which of the creator's videos on the brief this is (1 when they make one). */
  slot: number;
  approvedAt: string | null;
}

export interface BriefVideos {
  briefId: string;
  briefTitle: string;
  videos: { id: string; creatorName: string; link: string; slot: number; approvedAt: string | null }[];
}

export interface CampaignVideos {
  campaignId: string;
  campaignName: string;
  count: number;
  briefs: BriefVideos[];
}

export interface BrandVideos {
  brandId: string;
  brandName: string;
  count: number;
  campaigns: CampaignVideos[];
}

const byTime = (a: string | null, b: string | null) => (b ?? '').localeCompare(a ?? '');

export function groupVideos(rows: VideoRow[]): BrandVideos[] {
  const brands = new Map<string, BrandVideos>();
  for (const r of rows) {
    let brand = brands.get(r.brandId);
    if (!brand) brands.set(r.brandId, (brand = { brandId: r.brandId, brandName: r.brandName, count: 0, campaigns: [] }));
    let campaign = brand.campaigns.find((c) => c.campaignId === r.campaignId);
    if (!campaign) brand.campaigns.push((campaign = { campaignId: r.campaignId, campaignName: r.campaignName, count: 0, briefs: [] }));
    let brief = campaign.briefs.find((b) => b.briefId === r.briefId);
    if (!brief) campaign.briefs.push((brief = { briefId: r.briefId, briefTitle: r.briefTitle, videos: [] }));
    brief.videos.push({ id: r.id, creatorName: r.creatorName, link: r.link, slot: r.slot, approvedAt: r.approvedAt });
    campaign.count += 1;
    brand.count += 1;
  }

  const latest = (c: CampaignVideos) => c.briefs.flatMap((b) => b.videos.map((v) => v.approvedAt ?? '')).sort().at(-1) ?? '';
  const list = [...brands.values()].sort((a, b) => a.brandName.localeCompare(b.brandName));
  for (const brand of list) {
    brand.campaigns.sort((a, b) => latest(b).localeCompare(latest(a)) || a.campaignName.localeCompare(b.campaignName));
    for (const campaign of brand.campaigns) {
      campaign.briefs.sort((a, b) => a.briefTitle.localeCompare(b.briefTitle));
      for (const brief of campaign.briefs) brief.videos.sort((a, b) => byTime(a.approvedAt, b.approvedAt) || a.slot - b.slot);
    }
  }
  return list;
}
