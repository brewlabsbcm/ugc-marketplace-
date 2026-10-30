import Link from 'next/link';
import Button from '@/components/shared/Button';
import { cx, formatDate } from '@/lib/utils';
import { ageLabel, type RankedInboxItem } from '@/lib/inbox';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

/**
 * The landing page: a few real counts, and the top of the same queue
 * Action Required shows in full — this page doesn't compute anything of
 * its own, it's a summary view over getCreatorQueue/getInboxItems/
 * getAllBriefs, which the page component already fetched.
 */
export default function AdminDashboard({
  pendingApplications,
  briefRequestCount,
  liveBriefCount,
  totalBriefCount,
  actionItems,
}: {
  pendingApplications: number;
  /** Briefs brands sent that BCN hasn't reviewed yet. */
  briefRequestCount: number;
  liveBriefCount: number;
  totalBriefCount: number;
  actionItems: RankedInboxItem[];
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
          <p className={styles.detailLabel}>Brief requests</p>
          <p className={styles.cardTitle} style={briefRequestCount > 0 ? { color: 'var(--status-warning)' } : undefined}>
            {briefRequestCount}
          </p>
          <Button variant="ghost" size="small" href={`${ROUTES.admin.briefs}?tab=requests`}>
            Review requests
          </Button>
        </div>
        <div className={styles.card} style={{ marginBottom: 0 }}>
          <p className={styles.detailLabel}>Inbox</p>
          <p className={styles.cardTitle}>
            {actionItems.length}
            {actionItems.some((i) => i.overdueDays > 0) && (
              <span className={styles.overdueBadge} style={{ marginLeft: '0.6rem', fontSize: 'var(--step--1)' }}>
                {actionItems.filter((i) => i.overdueDays > 0).length} overdue
              </span>
            )}
          </p>
          <Button variant="ghost" size="small" href={ROUTES.admin.inbox}>
            Open inbox
          </Button>
        </div>
        <div className={styles.card} style={{ marginBottom: 0 }}>
          <p className={styles.detailLabel}>Published in Find work</p>
          <p className={styles.cardTitle}>
            {liveBriefCount} / {totalBriefCount}
          </p>
          <Button variant="ghost" size="small" href={`${ROUTES.admin.briefs}?tab=published`}>
            View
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
              <Link key={item.key} href={item.href} className={cx(styles.queueRow, styles.queueRowLink)}>
                <div className={styles.queueRowHead}>
                  <span className={styles.name}>{item.title}</span>
                  <span className={styles.queueBrand}>
                    {item.brandName} · {item.briefTitle}
                  </span>
                  {item.overdueDays > 0 ? (
                    <span className={styles.overdueBadge}>Overdue {ageLabel(item.overdueDays).toLowerCase()}</span>
                  ) : (
                    <span className={styles.muted}>{ageLabel(item.ageDays)}</span>
                  )}
                </div>
                {item.detail && <p className={styles.journeyStatusText}>{item.detail}</p>}
              </Link>
            ))}
            {actionItems.length > topItems.length && (
              <Button variant="ghost" size="small" href={ROUTES.admin.inbox}>
                See all {actionItems.length}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
