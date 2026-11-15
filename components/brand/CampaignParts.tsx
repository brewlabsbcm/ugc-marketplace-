import type { CampaignStatus } from '@/lib/types';
import type { Tone } from '@/components/shared/StatusPill';
import styles from './BrandCampaigns.module.css';

export const campaignTone = (s: CampaignStatus): Tone =>
  s === 'live' ? 'info' : s === 'completed' ? 'success' : s === 'requested' || s === 'paused' ? 'warning' : 'neutral';

/** Videos approved out of videos wanted, as a thin bar and a count. */
export function Progress({ approved, wanted }: { approved: number; wanted: number }) {
  const pct = wanted > 0 ? Math.min(100, Math.round((approved / wanted) * 100)) : 0;
  return (
    <span className={styles.progress} aria-label={`${approved} of ${wanted} videos approved`}>
      <span className={styles.bar}>
        <span className={styles.fill} style={{ width: `${pct}%` }} />
      </span>
      <span className={styles.count}>
        {wanted > 0 ? `${approved} of ${wanted} videos` : 'No videos yet'}
      </span>
    </span>
  );
}
