import type { ActionRequiredItem, ShortlistEntry } from '@/lib/data/brief';
import type { Brief } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import styles from './admin.module.css';

/**
 * The brief-level "where are we" summary — campaign status, overall
 * progress, how much is pending, and the single next thing to do. Sits
 * above the Brief/Actions tabs (BriefForm/BriefActions, switched by
 * BriefTabs) so admin doesn't have to read every creator card to answer
 * that question. Pure display: no actions live here, those stay on the
 * per-creator cards in the Actions tab and in Action Required.
 */
export default function BriefOverview({
  brief,
  shortlist,
  pendingItems,
}: {
  brief: Brief;
  shortlist: ShortlistEntry[];
  pendingItems: ActionRequiredItem[];
}) {
  const accepted = shortlist.filter((s) => s.decision === 'accepted');
  const completed = accepted.filter((s) => s.journey.completedAt).length;
  const nextAction = pendingItems[0];

  return (
    <div className={styles.card}>
      <p className={styles.cardTitle}>Overview</p>
      <div className={styles.statGrid}>
        <div>
          <p className={styles.detailLabel}>Campaign status</p>
          <p className={styles.detailValue}>{brief.shared_at ? `Shared ${formatDate(brief.shared_at)}` : 'Not shared yet'}</p>
        </div>
        <div>
          <p className={styles.detailLabel}>Overall progress</p>
          <p className={styles.detailValue}>
            {accepted.length === 0 ? 'No creators accepted yet' : `${completed}/${accepted.length} completed`}
          </p>
        </div>
        <div>
          <p className={styles.detailLabel}>Pending actions</p>
          <p className={styles.detailValue}>
            {pendingItems.length === 0 ? 'Nothing pending' : `${pendingItems.length} item${pendingItems.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <div>
          <p className={styles.detailLabel}>Next action</p>
          <p className={styles.detailValue}>
            {nextAction ? `${nextAction.creatorName}: ${nextAction.detail}` : 'Nothing needs you right now'}
          </p>
        </div>
      </div>
    </div>
  );
}
