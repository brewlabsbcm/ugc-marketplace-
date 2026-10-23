import Link from 'next/link';
import { LayoutGrid, CircleAlert, Users, Clock } from 'lucide-react';
import Button from '@/components/shared/Button';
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
  // The other kind of "pending" — a self-submitted brief BCN hasn't reviewed
  // yet. Different queue, different owner of the next action (BCN, not the
  // brand), but both are "waiting on something" from the brand's point of
  // view, so they're surfaced together here instead of only in two
  // separate, easy-to-miss places (a static line on Briefs vs. the
  // Approvals tab).
  const pendingReview = briefs.filter(({ brief }) => brief.origin === 'brand' && brief.review_status === 'pending');
  const acceptedCreators = briefs.reduce(
    (sum, b) => sum + b.shortlist.filter((s) => s.decision === 'accepted').length,
    0
  );

  if (briefs.length === 0) {
    return (
      <div className={styles.overviewEmpty}>
        <p className={styles.groupHint}>
          You&rsquo;ll see your campaigns here once BCN sets one up for you — or request one yourself right now.
        </p>
        <div style={{ marginTop: 'var(--space-4)' }}>
          <Button variant="primary" href={ROUTES.brand.createBrief}>
            Create your first brief
          </Button>
        </div>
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
        <Link href={ROUTES.brand.dashboard} className={cx(styles.statTile, 'glass')}>
          <Clock size={18} aria-hidden="true" />
          <span className={styles.statValue}>{pendingReview.length}</span>
          <span className={styles.statLabel}>Pending BCN review</span>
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

      {(pendingReview.length > 0 || pendingApprovals.length > 0) && (
        <div className={styles.section}>
          <p className={styles.sectionTitle}>Needs attention</p>
          <div className={styles.overviewList}>
            {pendingReview.map(({ brief }) => (
              <Link key={brief.id} href={ROUTES.brand.dashboard} className={cx(styles.overviewRow, 'glass')}>
                <div>
                  <p className={styles.approvalBrief}>{brief.title}</p>
                  <p className={styles.overviewRowTitle}>Submitted — waiting on BCN&rsquo;s review</p>
                </div>
              </Link>
            ))}
            {pendingApprovals.map((a) => (
              <Link key={a.id} href={ROUTES.brand.approvals} className={cx(styles.overviewRow, 'glass')}>
                <div>
                  <p className={styles.approvalBrief}>
                    {a.briefTitle} &middot; {a.creatorName}
                  </p>
                  <p className={styles.overviewRowTitle}>{a.stageLabel} — waiting on you</p>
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
