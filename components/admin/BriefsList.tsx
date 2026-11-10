import Link from 'next/link';
import DataTable, { type Column } from '@/components/shared/DataTable';
import Button from '@/components/shared/Button';
import CampaignPhasePill from './CampaignPhasePill';
import WhoBar from './WhoBar';
import { campaignPhase, type CampaignPhase } from '@/lib/tracker';
import { cx, formatDate, formatINR } from '@/lib/utils';
import type { BriefRow, BriefWithBrand } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

export type BriefsTab = 'needs' | 'running' | 'setup' | 'finished' | 'all';

const TABS: { key: BriefsTab; label: string }[] = [
  { key: 'needs', label: 'Needs us' },
  { key: 'running', label: 'Running' },
  { key: 'setup', label: 'Setting up' },
  { key: 'finished', label: 'Finished' },
  { key: 'all', label: 'All' },
];

const EMPTY: Record<BriefsTab, string> = {
  needs: 'Nothing needs us right now.',
  running: 'No campaigns running.',
  setup: 'No campaigns being set up.',
  finished: 'No finished campaigns yet.',
  all: 'No active briefs yet. Accept a request, or start one with New brief.',
};

export const phaseOf = (b: BriefRow): CampaignPhase =>
  campaignPhase(b, { accepted: b.tracker.accepted, paid: b.tracker.paidCount });

/** Something on it is BCN's move: a brand's new request, applicants to
 *  look at, or a creator whose next step is ours. */
export const needsUs = (b: BriefRow & { waitingApplications?: number }) =>
  phaseOf(b) === 'request' || (b.waitingApplications ?? 0) > 0 || b.tracker.who.bcn > 0;

function inTab(brief: BriefWithBrand, tab: BriefsTab) {
  const phase = phaseOf(brief);
  if (tab === 'all') return true;
  if (tab === 'needs') return needsUs(brief);
  if (tab === 'setup') return phase === 'setup' || phase === 'request';
  return phase === tab;
}

const PHASE_ORDER = ['request', 'running', 'setup', 'finished', 'declined'];

/** Campaigns that need us first, then running, setting up and finished. */
const byUrgency = (a: BriefWithBrand, b: BriefWithBrand) =>
  Number(needsUs(b)) - Number(needsUs(a)) ||
  PHASE_ORDER.indexOf(phaseOf(a)) - PHASE_ORDER.indexOf(phaseOf(b)) ||
  b.created_at.localeCompare(a.created_at);

/** Shared by the Briefs tab and a brand's own page: one row per campaign
 *  with who its creators are waiting on, what's due and the money. */
export function briefColumns(showBrand: boolean): Column<BriefWithBrand | (BriefRow & Partial<BriefWithBrand>)>[] {
  const href = (b: BriefRow) => `${ROUTES.admin.brands}/${b.brand_id}/briefs/${b.id}`;
  return [
    {
      header: 'Campaign',
      cell: (b) => (
        <span>
          <Link href={href(b)} className={styles.name}>
            {b.title}
          </Link>
          {showBrand && b.brandName && <span className={styles.sheetSub}>{b.brandName}</span>}
          {(b.waitingApplications ?? 0) > 0 && (
            <Link href={`${href(b)}?tab=add`} className={styles.appliedTag} style={{ display: 'inline-block', marginTop: '0.3rem' }}>
              {b.waitingApplications} applied
            </Link>
          )}
        </span>
      ),
    },
    { header: 'Stage', cell: (b) => <CampaignPhasePill phase={phaseOf(b)} inFindWork={b.open_for_applications} /> },
    { header: 'Creators', cell: (b) => <WhoBar who={b.tracker.who} /> },
    {
      header: 'Needs us',
      cell: (b) =>
        b.tracker.who.bcn > 0 ? (
          <span className={styles.pendingBadge}>{b.tracker.who.bcn}</span>
        ) : (
          <span className={styles.muted}>—</span>
        ),
    },
    {
      header: 'Next due',
      cell: (b) =>
        b.tracker.overdue > 0 ? (
          <span className={styles.overdueBadge}>{b.tracker.overdue} late</span>
        ) : b.tracker.nextDue ? (
          formatDate(b.tracker.nextDue)
        ) : (
          <span className={styles.muted}>—</span>
        ),
    },
    {
      header: 'Creator pay',
      cell: (b) =>
        b.tracker.pay > 0 ? (
          <span>
            {formatINR(b.tracker.pay)}
            <span className={styles.sheetSub}>{formatINR(b.tracker.paid)} paid</span>
          </span>
        ) : (
          <span className={styles.muted}>—</span>
        ),
    },
    {
      header: 'Owner',
      cell: (b) =>
        b.owner_email ? (
          b.owner_email.split('@')[0].replace(/^\w/, (c) => c.toUpperCase())
        ) : (
          <span className={styles.muted}>Nobody</span>
        ),
    },
    {
      header: '',
      cell: (b) => (
        <Button
          variant={phaseOf(b) === 'request' || b.tracker.who.bcn > 0 ? 'primary' : 'ghost'}
          size="small"
          href={`${href(b)}${phaseOf(b) === 'request' ? '?tab=brief' : (b.waitingApplications ?? 0) > 0 && b.tracker.who.bcn === 0 ? '?tab=add' : ''}`}
        >
          {phaseOf(b) === 'request' ? 'Review' : 'Open'}
        </Button>
      ),
    },
  ];
}

/** Briefs → Active: every accepted or BCN-made campaign across every
 *  brand, the ones needing us first. The filters (Needs us, Running,
 *  Setting up, Finished, All) are each their own URL (?tab=), so the back
 *  button lands on the one it came from. Brand requests waiting for review
 *  are on Briefs → Requests instead (BriefRequests). */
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
  const shown = briefs.filter((b) => inTab(b, tab)).sort(byUrgency);
  const href = (t: BriefsTab, m: boolean) => `${ROUTES.admin.briefs}?tab=${t}${m ? '&mine=1' : ''}`;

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
                <span className={cx(styles.filterCount, key === 'needs' && count > 0 && styles.filterCountHot)}>{count}</span>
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
      <div className={styles.tableScroll}>
        <DataTable columns={briefColumns(true)} rows={shown} emptyLabel={EMPTY[tab]} />
      </div>
    </div>
  );
}
