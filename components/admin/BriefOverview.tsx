import { Radio, TrendingUp, CircleAlert, ArrowRight } from 'lucide-react';
import type { ShortlistEntry } from '@/lib/data/brief';
import type { RankedInboxItem } from '@/lib/inbox';
import BriefOwnerSelect from './BriefOwnerSelect';
import type { Brief } from '@/lib/types';
import BriefStatusPill from './BriefStatusPill';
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
  admins,
}: {
  brief: Brief;
  shortlist: ShortlistEntry[];
  /** This brief's items from the Inbox (lib/data/inbox.ts), most urgent first. */
  pendingItems: RankedInboxItem[];
  admins: readonly string[];
}) {
  const accepted = shortlist.filter((s) => s.decision === 'accepted');
  const completed = accepted.filter((s) => s.journey.completedAt).length;
  const nextAction = pendingItems[0];
  const hasPending = pendingItems.length > 0;

  return (
    <div className={styles.card}>
      <div className={styles.sectionHead}>
        <p className={styles.cardTitle} style={{ marginBottom: 0 }}>
          Overview
        </p>
        <span className={styles.filterBar} style={{ marginBottom: 0 }}>
          <span className={styles.muted}>Owner</span>
          <BriefOwnerSelect briefId={brief.id} brandId={brief.brand_id} owner={brief.owner_email} admins={admins} />
        </span>
      </div>
      <div className={styles.statGrid}>
        <div>
          <p className={styles.detailLabel}>
            <Radio size={13} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: '0.3rem' }} />
            Campaign status
          </p>
          <p className={styles.detailValue}>
            <BriefStatusPill brief={brief} acceptedCount={accepted.length} />
          </p>
        </div>
        <div>
          <p className={styles.detailLabel}>
            <TrendingUp size={13} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: '0.3rem' }} />
            Overall progress
          </p>
          <p className={styles.detailValue}>
            {brief.creators_needed !== null && `${accepted.length} of ${brief.creators_needed} picked · `}
            {accepted.length === 0 ? 'No creators accepted yet' : `${completed}/${accepted.length} completed`}
          </p>
        </div>
        <div>
          <p className={styles.detailLabel}>
            <CircleAlert size={13} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: '0.3rem' }} />
            Pending actions
          </p>
          <p className={styles.detailValue} style={hasPending ? { color: 'var(--status-warning)' } : undefined}>
            {hasPending ? `${pendingItems.length} item${pendingItems.length === 1 ? '' : 's'}` : 'Nothing pending'}
            {pendingItems.some((i) => i.overdueDays > 0) && (
              <span className={styles.overdueBadge} style={{ marginLeft: '0.5rem' }}>
                {pendingItems.filter((i) => i.overdueDays > 0).length} overdue
              </span>
            )}
          </p>
        </div>
        <div>
          <p className={styles.detailLabel}>
            <ArrowRight size={13} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: '0.3rem' }} />
            Next action
          </p>
          <p className={styles.detailValue}>
            {nextAction ? (
              <a href={nextAction.href} className={styles.socialLink}>
                {nextAction.title}
              </a>
            ) : (
              'Nothing needs you right now'
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
