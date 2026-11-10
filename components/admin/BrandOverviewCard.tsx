import Link from 'next/link';
import type { BrandOverview } from '@/lib/data/brandOverview';
import { ROUTES } from '@/lib/routes';
import { formatDate } from '@/lib/utils';
import { ageLabel } from '@/lib/inbox';
import styles from './admin.module.css';

const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));

/** A brand at a glance on its admin page: campaigns running, when BCN
 *  last heard from the brand, and anything sitting with them for approval. */
export default function BrandOverviewCard({ brandId, overview }: { brandId: string; overview: BrandOverview }) {
  const briefHref = (briefId: string, tab = '') => `${ROUTES.admin.brands}/${brandId}/briefs/${briefId}${tab}`;

  return (
    <div className={styles.card}>
      <p className={styles.cardTitle}>Overview</p>
      <div className={styles.statGrid} style={{ marginBottom: overview.pendingApprovals.length || overview.recentMessages.length ? '1.4rem' : 0 }}>
        <div>
          <p className={styles.detailLabel}>Active campaigns</p>
          <p className={styles.detailValue}>{overview.activeCampaigns}</p>
        </div>
        <div>
          <p className={styles.detailLabel}>Waiting on them</p>
          <p className={styles.detailValue}>
            {overview.pendingApprovals.length === 0
              ? 'Nothing'
              : `${overview.pendingApprovals.length} approval${overview.pendingApprovals.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <div>
          <p className={styles.detailLabel}>Messages</p>
          <p className={styles.detailValue}>
            {overview.recentMessages.length === 0 ? 'None yet' : `Last ${formatDate(overview.recentMessages[0].at)}`}
          </p>
        </div>
        <div>
          <p className={styles.detailLabel}>Last heard from them</p>
          <p className={styles.detailValue}>
            {overview.lastContact ? (
              <>
                {daysSince(overview.lastContact.at) === 0 ? 'Today' : `${ageLabel(daysSince(overview.lastContact.at))} ago`}
                <span className={styles.muted}> · {overview.lastContact.what}</span>
              </>
            ) : (
              <span className={styles.muted}>Never</span>
            )}
          </p>
        </div>
      </div>

      {overview.pendingApprovals.length > 0 && (
        <>
          <p className={styles.detailLabel}>Waiting on the brand to approve ({overview.pendingApprovals.length})</p>
          <div className={styles.historyTable} style={{ marginBottom: '1.2rem' }}>
            {overview.pendingApprovals.map((a) => (
              <Link key={a.id} href={briefHref(a.briefId, '?tab=actions')} className={styles.historyRow}>
                <span className={styles.name}>
                  {a.creatorName}&rsquo;s {a.stage.toLowerCase()}
                </span>
                <span className={styles.muted}>{a.briefTitle}</span>
                <span className={styles.muted}>Sent {formatDate(a.since)}</span>
                <span className={styles.muted}>
                  {daysSince(a.since) === 0 ? 'Sent today' : `${ageLabel(daysSince(a.since))} waiting`}
                </span>
              </Link>
            ))}
          </div>
        </>
      )}

      {overview.recentMessages.length > 0 && (
        <>
          <p className={styles.detailLabel}>Recent messages</p>
          <div className={styles.historyTable}>
            {overview.recentMessages.map((m) => (
              <Link key={m.id} href={briefHref(m.briefId, "?tab=messages")} className={styles.historyRow}>
                <span className={styles.inboxDetail}>
                  <strong>{m.author === 'bcn' ? 'BCN' : 'Brand'}:</strong> {m.body}
                </span>
                <span className={styles.muted}>{m.briefTitle}</span>
                <span className={styles.muted}>{formatDate(m.at)}</span>
                <span />
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
