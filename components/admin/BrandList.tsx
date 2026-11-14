import Link from 'next/link';
import DataTable, { type Column } from '@/components/shared/DataTable';
import StatusPill from '@/components/shared/StatusPill';
import Button from '@/components/shared/Button';
import WhoBar from './WhoBar';
import { needsUs, phaseOf } from './BriefsList';
import { formatDate, formatINR } from '@/lib/utils';
import type { BrandRow } from '@/lib/data/brand';
import type { BriefWithBrand } from '@/lib/data/brief';
import type { Who } from '@/lib/tracker';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

interface BrandLine extends BrandRow {
  running: number;
  campaigns: number;
  needs: number;
  who: Record<Who, number>;
  pay: number;
}

/** Every brand on one screen: how many campaigns are running, where their
 *  creators stand, what needs us, and what's waiting on the brand. The
 *  brands with something for us come first. */
export default function BrandList({ brands, briefs }: { brands: BrandRow[]; briefs: BriefWithBrand[] }) {
  const lines: BrandLine[] = brands
    .map((b) => {
      const own = briefs.filter((x) => x.brand_id === b.id);
      const who: Record<Who, number> = { bcn: 0, creator: 0, brand: 0, done: 0, out: 0 };
      for (const x of own) for (const w of Object.keys(who) as Who[]) who[w] += x.tracker.who[w];
      return {
        ...b,
        campaigns: own.length,
        running: own.filter((x) => phaseOf(x) === 'running').length,
        needs: own.filter((x) => needsUs(x)).length,
        who,
        pay: own.reduce((sum, x) => sum + x.tracker.pay, 0),
      };
    })
    .sort((a, b) => Number(b.needs > 0) - Number(a.needs > 0) || b.running - a.running || a.name.localeCompare(b.name));

  const columns: Column<BrandLine>[] = [
    {
      header: 'Brand',
      cell: (b) => (
        <span>
          <Link href={`${ROUTES.admin.brands}/${b.id}`} className={styles.name}>
            {b.name}
          </Link>
          <span className={styles.sheetSub}>
            {b.contact_email ?? 'No contact email'}
            {b.contact_phone && ` · ${b.contact_phone}`}
          </span>
        </span>
      ),
    },
    {
      header: 'Campaigns',
      cell: (b) =>
        b.campaigns === 0 ? (
          <span className={styles.muted}>None yet</span>
        ) : (
          <span>
            {b.running} running
            <span className={styles.sheetSub}>{b.campaigns} in all</span>
          </span>
        ),
    },
    { header: 'Creators', cell: (b) => <WhoBar who={b.who} /> },
    {
      header: 'Needs us',
      cell: (b) =>
        b.needs > 0 ? (
          <span className={styles.pendingBadge}>
            {b.needs} campaign{b.needs === 1 ? '' : 's'}
          </span>
        ) : (
          <span className={styles.muted}>None</span>
        ),
    },
    {
      header: 'With brand',
      cell: (b) => (b.who.brand > 0 ? `${b.who.brand} to approve` : <span className={styles.muted}>None</span>),
    },
    { header: 'Creator pay', cell: (b) => (b.pay > 0 ? formatINR(b.pay) : <span className={styles.muted}>None</span>) },
    {
      header: 'Brand login',
      cell: (b) =>
        !b.auth_user_id ? (
          <span className={styles.muted}>No login</span>
        ) : b.last_sign_in_at ? (
          formatDate(b.last_sign_in_at)
        ) : (
          'Never signed in'
        ),
    },
    { header: 'Status', cell: (b) => <StatusPill status={b.status} /> },
    {
      header: '',
      cell: (b) => (
        <Button variant={b.needs > 0 ? 'primary' : 'ghost'} size="small" href={`${ROUTES.admin.brands}/${b.id}`}>
          Open
        </Button>
      ),
    },
  ];

  const active = lines.filter((b) => b.status === 'active');
  const inactive = lines.filter((b) => b.status !== 'active');

  return (
    <div>
      <div className={styles.sectionHead}>
        <p className={styles.sectionTitle}>
          {active.length} brand{active.length === 1 ? '' : 's'}
        </p>
        <Button href={`${ROUTES.admin.brands}/new`} size="small">
          New brand
        </Button>
      </div>
      <div className={styles.tableScroll}>
        <DataTable columns={columns} rows={active} emptyLabel="No brands yet. Add one, then start its first brief." />
      </div>
      {inactive.length > 0 && (
        <details className={styles.editDetails}>
          <summary>Inactive brands ({inactive.length})</summary>
          <div className={styles.tableScroll}>
            <DataTable columns={columns} rows={inactive} />
          </div>
        </details>
      )}
    </div>
  );
}
