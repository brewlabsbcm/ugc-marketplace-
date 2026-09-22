import Link from 'next/link';
import Button from '@/components/shared/Button';
import { cx, formatDate } from '@/lib/utils';
import type { ActionRequiredItem } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

/**
 * The landing page: a few real counts, and the top of the same queue
 * Action Required shows in full — this page doesn't compute anything of
 * its own, it's a summary view over getCreatorQueue/getActionRequiredItems/
 * getAllBriefs, which the page component already fetched.
 */
export default function AdminDashboard({
  pendingApplications,
  liveBriefCount,
  totalBriefCount,
  actionItems,
}: {
  pendingApplications: number;
  liveBriefCount: number;
  totalBriefCount: number;
  actionItems: ActionRequiredItem[];
}) {
  const topItems = actionItems.slice(0, 5);

  return (
    <div>
      <div className={styles.statGrid}>
        <div className={styles.card} style={{ marginBottom: 0 }}>
          <p className={styles.detailLabel}>Applications pending</p>
          <p className={styles.cardTitle}>{pendingApplications}</p>
          <Button variant="ghost" size="small" href={ROUTES.admin.creators}>
            Review
          </Button>
        </div>
        <div className={styles.card} style={{ marginBottom: 0 }}>
          <p className={styles.detailLabel}>Action required</p>
          <p className={styles.cardTitle}>{actionItems.length}</p>
          <Button variant="ghost" size="small" href={ROUTES.admin.actionRequired}>
            Open queue
          </Button>
        </div>
        <div className={styles.card} style={{ marginBottom: 0 }}>
          <p className={styles.detailLabel}>Live briefs</p>
          <p className={styles.cardTitle}>
            {liveBriefCount} / {totalBriefCount}
          </p>
          <Button variant="ghost" size="small" href={ROUTES.admin.briefs}>
            View all
          </Button>
        </div>
      </div>

      <div className={styles.card}>
        <p className={styles.cardTitle}>Needs you next</p>
        {topItems.length === 0 ? (
          <p className={styles.muted}>Nothing pending — you&rsquo;re caught up.</p>
        ) : (
          <>
            {topItems.map((item) => (
              <Link
                key={`${item.kind}-${item.briefId}-${item.creatorId}`}
                href={`${ROUTES.admin.brands}/${item.brandId}/briefs/${item.briefId}`}
                className={cx(styles.queueRow, styles.queueRowLink)}
              >
                <div className={styles.queueRowHead}>
                  <span className={styles.name}>{item.creatorName}</span>
                  <span className={styles.queueBrand}>
                    {item.brandName} · {item.briefTitle}
                  </span>
                  <span className={styles.muted}>{formatDate(item.since)}</span>
                </div>
                <p className={styles.journeyStatusText}>{item.detail}</p>
              </Link>
            ))}
            {actionItems.length > topItems.length && (
              <Button variant="ghost" size="small" href={ROUTES.admin.actionRequired}>
                See all {actionItems.length}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
