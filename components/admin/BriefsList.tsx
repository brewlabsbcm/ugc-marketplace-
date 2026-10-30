import Link from 'next/link';
import DataTable, { type Column } from '@/components/shared/DataTable';
import Button from '@/components/shared/Button';
import BriefStatusPill from './BriefStatusPill';
import { adminBriefStatus, type AdminBriefStatusKey } from '@/lib/nextStep';
import { cx, formatDate, formatINR } from '@/lib/utils';
import type { BriefWithBrand } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

export type BriefsTab = 'requests' | 'unpublished' | 'published' | 'closed' | 'all';

const TABS: { key: BriefsTab; label: string; statuses: AdminBriefStatusKey[] | null }[] = [
  { key: 'requests', label: 'Requests', statuses: ['request'] },
  { key: 'unpublished', label: 'Not published', statuses: ['unpublished'] },
  { key: 'published', label: 'Published', statuses: ['published'] },
  { key: 'closed', label: 'Closed', statuses: ['closed'] },
  { key: 'all', label: 'All', statuses: null },
];

const EMPTY: Record<BriefsTab, string> = {
  requests: 'No new requests. Briefs brands send show up here first.',
  unpublished: 'Nothing waiting to be published.',
  published: 'Nothing is live in Find work right now.',
  closed: 'No closed briefs.',
  all: 'No briefs yet.',
};

function inTab(brief: BriefWithBrand, tab: BriefsTab) {
  const statuses = TABS.find((t) => t.key === tab)!.statuses;
  return statuses === null || statuses.includes(adminBriefStatus(brief, brief.accepted_count).key);
}

/** The tab to open on: new requests first, when there are any. */
export function defaultBriefsTab(briefs: BriefWithBrand[]): BriefsTab {
  return briefs.some((b) => inTab(b, 'requests')) ? 'requests' : 'all';
}

/** The flat view of every brief across every brand, grouped by where each
 *  stands for BCN: requests from brands to review, briefs not yet
 *  published, live in Find work, and closed. Each tab is its own URL
 *  (?tab=), so a brief's back button lands on the tab it came from. */
export default function BriefsList({
  briefs: allBriefs,
  tab,
  mine,
  sessionEmail,
}: {
  briefs: BriefWithBrand[];
  tab: BriefsTab;
  /** Only the briefs the signed-in admin owns. */
  mine: boolean;
  sessionEmail: string;
}) {
  const briefs = mine ? allBriefs.filter((b) => b.owner_email === sessionEmail) : allBriefs;
  const shown = briefs.filter((b) => inTab(b, tab));
  const href = (t: BriefsTab, m: boolean) => `${ROUTES.admin.briefs}?tab=${t}${m ? '&mine=1' : ''}`;

  const columns: Column<BriefWithBrand>[] = [
    { header: 'Brand', cell: (b) => b.brandName },
    {
      header: 'Brief',
      cell: (b) => (
        <span>
          <span className={styles.name}>{b.title}</span>
          {b.waitingApplications > 0 && (
            <Link
              href={`${ROUTES.admin.brands}/${b.brand_id}/briefs/${b.id}?tab=actions`}
              className={styles.appliedTag}
              style={{ display: 'inline-block', marginTop: '0.3rem' }}
            >
              {b.waitingApplications} applied
            </Link>
          )}
        </span>
      ),
    },
    { header: 'Status', cell: (b) => <BriefStatusPill brief={b} acceptedCount={b.accepted_count} /> },
    {
      header: 'Picked',
      cell: (b) =>
        b.creators_needed !== null ? (
          <span style={b.accepted_count >= b.creators_needed ? { color: 'var(--status-success)' } : undefined}>
            {b.accepted_count}/{b.creators_needed}
          </span>
        ) : (
          <span>{b.accepted_count}</span>
        ),
    },
    {
      header: 'Owner',
      cell: (b) =>
        b.owner_email ? (
          b.owner_email.split('@')[0].replace(/^\w/, (c) => c.toUpperCase())
        ) : (
          <span className={styles.muted}>Unassigned</span>
        ),
    },
    {
      header: 'Brand price',
      cell: (b) =>
        b.estimated_pay || b.max_budget !== null ? (
          <span>
            {b.estimated_pay}
            {b.max_budget !== null && <div className={styles.muted}>Budget {formatINR(b.max_budget)}</div>}
          </span>
        ) : (
          <span className={styles.muted}>Not given</span>
        ),
    },
    {
      header: 'Creator pay',
      cell: (b) =>
        b.creatorPay !== null ? formatINR(b.creatorPay) : <span className={styles.pendingBadge}>Not set</span>,
    },
    {
      header: 'Progress',
      cell: (b) =>
        b.accepted_count === 0 ? (
          <span className={styles.muted}>No creators yet</span>
        ) : (
          <span>
            {b.completed_count}/{b.accepted_count} completed
          </span>
        ),
    },
    { header: 'Created', cell: (b) => formatDate(b.created_at) },
    {
      header: 'Action',
      cell: (b) => (
        <Button
          variant="ghost"
          size="small"
          href={`${ROUTES.admin.brands}/${b.brand_id}/briefs/${b.id}${b.waitingApplications > 0 ? '?tab=actions' : ''}`}
        >
          {adminBriefStatus(b, b.accepted_count).key === 'request'
            ? 'Review'
            : b.waitingApplications > 0
              ? 'See applicants'
              : 'Open'}
        </Button>
      ),
    },
  ];

  return (
    <div>
      <div className={styles.sectionHead}>
        <nav className={styles.filterTabs} aria-label="Show briefs">
          {TABS.map(({ key, label }) => {
            const count = briefs.filter((b) => inTab(b, key)).length;
            return (
              <Link
                key={key}
                href={href(key, mine)}
                className={cx(styles.filterTab, tab === key && styles.filterTabActive)}
                aria-current={tab === key ? 'page' : undefined}
              >
                {label}
                <span className={cx(styles.filterCount, key === 'requests' && count > 0 && styles.filterCountHot)}>
                  {count}
                </span>
              </Link>
            );
          })}
        </nav>
        <span className={styles.filterBar} style={{ marginBottom: 0 }}>
          <Link
            href={href(tab, !mine)}
            className={cx(styles.filterTab, mine && styles.filterTabActive)}
            aria-pressed={mine}
            style={{ border: '1px solid var(--bcm-line)' }}
          >
            Only mine
          </Link>
          <Button href={`${ROUTES.admin.briefs}/new`} size="small">
            New brief
          </Button>
        </span>
      </div>
      <DataTable columns={columns} rows={shown} emptyLabel={EMPTY[tab]} />
    </div>
  );
}
