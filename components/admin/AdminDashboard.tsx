import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ageLabel, type RankedInboxItem } from '@/lib/inbox';
import { ROUTES } from '@/lib/routes';
import { cx } from '@/lib/utils';
import styles from './AdminDashboard.module.css';

/**
 * Admin's landing page: four counts, each a link to where it's handled,
 * then the top of the Inbox. Nothing here is computed; the page reads
 * counts from the database and the ranked Inbox.
 */
export default function AdminDashboard({
  pendingApplications,
  briefRequestCount,
  liveBriefCount,
  totalBriefCount,
  actionItems,
}: {
  pendingApplications: number;
  briefRequestCount: number;
  liveBriefCount: number;
  totalBriefCount: number;
  actionItems: RankedInboxItem[];
}) {
  const overdue = actionItems.filter((i) => i.overdueDays > 0).length;
  const top = actionItems.slice(0, 6);

  const stats = [
    { label: 'Inbox', value: actionItems.length, note: overdue ? `${overdue} overdue` : 'Nothing overdue', hot: overdue > 0, href: ROUTES.admin.inbox },
    { label: 'New applicants', value: pendingApplications, note: 'Waiting for review', hot: pendingApplications > 0, href: ROUTES.admin.creators },
    { label: 'Brief requests', value: briefRequestCount, note: 'Sent by brands', hot: briefRequestCount > 0, href: ROUTES.admin.briefRequests },
    { label: 'Open in Find work', value: liveBriefCount, note: `of ${totalBriefCount} briefs`, hot: false, href: ROUTES.admin.briefs },
  ];

  return (
    <div className={styles.wrap}>
      <div className={styles.stats}>
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className={cx(styles.stat, s.hot && styles.statHot)}>
            <span className={styles.statLabel}>{s.label}</span>
            <span className={styles.statValue}>{s.value}</span>
            <span className={styles.statNote}>{s.note}</span>
          </Link>
        ))}
      </div>

      <section className={styles.panel} aria-labelledby="next-title">
        <div className={styles.panelHead}>
          <h2 id="next-title" className={styles.panelTitle}>
            Needs you next
          </h2>
          {actionItems.length > top.length && (
            <Link href={ROUTES.admin.inbox} className={styles.seeAll}>
              All {actionItems.length} in Inbox <ArrowRight size={14} aria-hidden="true" />
            </Link>
          )}
        </div>
        {top.length === 0 ? (
          <p className={styles.empty}>Nothing waiting. You&rsquo;re caught up.</p>
        ) : (
          <ul className={styles.list}>
            {top.map((item) => (
              <li key={item.key}>
                <Link href={item.href} className={styles.row}>
                  <span className={styles.rowMain}>
                    <span className={styles.rowTitle}>{item.title}</span>
                    <span className={styles.rowContext}>
                      {item.brandName} · {item.briefTitle}
                    </span>
                  </span>
                  <span className={cx(styles.age, item.overdueDays > 0 && styles.ageLate)}>
                    {item.overdueDays > 0 ? `${ageLabel(item.overdueDays)} late` : ageLabel(item.ageDays)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
