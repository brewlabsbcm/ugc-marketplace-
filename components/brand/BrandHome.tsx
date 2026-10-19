import Link from 'next/link';
import { LayoutGrid, CircleAlert, Users } from 'lucide-react';
import { cx } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import type { BrandDashboardBrief } from '@/lib/data/brief';
import type { BrandApprovalView } from '@/lib/data/approvals';
import styles from './brand.module.css';

export default function BrandHome({
  briefs,
  approvals,
}: {
  briefs: BrandDashboardBrief[];
  approvals: BrandApprovalView[];
}) {
  const pendingApprovals = approvals.filter((a) => a.status === 'pending');
  const acceptedCreators = briefs.reduce(
    (sum, b) => sum + b.shortlist.filter((s) => s.decision === 'accepted').length,
    0
  );

  if (briefs.length === 0) {
    return (
      <div className={styles.overviewEmpty}>
        <p className={styles.groupHint}>You&rsquo;ll see your campaigns here once BCN sets one up for you.</p>
      </div>
    );
  }

  return (
    <div>
      <div className={styles.statRow}>
        <Link href={ROUTES.brand.dashboard} className={cx(styles.statTile, 'glass')}>
          <LayoutGrid size={18} aria-hidden="true" />
          <span className={styles.statValue}>{briefs.length}</span>
          <span className={styles.statLabel}>Active briefs</span>
        </Link>
        <Link href={ROUTES.brand.approvals} className={cx(styles.statTile, 'glass')}>
          <CircleAlert size={18} aria-hidden="true" />
          <span className={styles.statValue}>{pendingApprovals.length}</span>
          <span className={styles.statLabel}>Needs your approval</span>
        </Link>
        <Link href={ROUTES.brand.dashboard} className={cx(styles.statTile, 'glass')}>
          <Users size={18} aria-hidden="true" />
          <span className={styles.statValue}>{acceptedCreators}</span>
          <span className={styles.statLabel}>Accepted creators</span>
        </Link>
      </div>

      {pendingApprovals.length > 0 && (
        <div className={styles.section}>
          <p className={styles.sectionTitle}>Needs your approval</p>
          <div className={styles.overviewList}>
            {pendingApprovals.map((a) => (
              <Link key={a.id} href={ROUTES.brand.approvals} className={cx(styles.overviewRow, 'glass')}>
                <div>
                  <p className={styles.approvalBrief}>
                    {a.briefTitle} &middot; {a.creatorName}
                  </p>
                  <p className={styles.overviewRowTitle}>{a.stageLabel}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className={styles.section}>
        <p className={styles.sectionTitle}>Your briefs</p>
        <div className={styles.overviewList}>
          {briefs.map(({ brief, shortlist }) => (
            <Link key={brief.id} href={ROUTES.brand.dashboard} className={cx(styles.overviewRow, 'glass')}>
              <div>
                <p className={styles.overviewRowTitle}>{brief.title}</p>
                <p className={styles.approvalBrief}>
                  {shortlist.filter((s) => s.decision === 'accepted').length} accepted
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
