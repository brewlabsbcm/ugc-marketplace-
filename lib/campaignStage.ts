import type { Tone } from '@/components/shared/StatusPill';
import type { Campaign, CampaignStats } from '@/lib/types';

/**
 * Where a campaign is, in the four stages every campaign goes through:
 * creators, videos, invoices and payment, completed. Worked out from the
 * campaign_stats view, so every page says the same thing.
 */
export type CampaignStage = 'draft' | 'requested' | 'casting' | 'production' | 'payments' | 'paused' | 'completed' | 'cancelled';

export function campaignStage(c: Pick<Campaign, 'status'>, s: CampaignStats | null): CampaignStage {
  if (c.status !== 'live') return c.status;
  if (!s || s.open_offers > 0 || s.videos_placed === 0 || s.videos_placed < s.videos_needed) return 'casting';
  if (s.videos_approved < s.videos_placed) return 'production';
  return 'payments';
}

export const STAGE_LABEL: Record<CampaignStage, { label: string; tone: Tone }> = {
  draft: { label: 'Brand draft', tone: 'neutral' },
  requested: { label: 'Requested', tone: 'warning' },
  casting: { label: 'Finding creators', tone: 'info' },
  production: { label: 'In production', tone: 'warning' },
  payments: { label: 'Paying creators', tone: 'warning' },
  paused: { label: 'Paused', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
