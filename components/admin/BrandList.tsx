import DataTable, { type Column } from '@/components/shared/DataTable';
import StatusPill from '@/components/shared/StatusPill';
import Button from '@/components/shared/Button';
import { formatDate } from '@/lib/utils';
import type { BrandRow } from '@/lib/data/brand';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

export default function BrandList({ brands }: { brands: BrandRow[] }) {
  const columns: Column<BrandRow>[] = [
    { header: 'Brand', cell: (b) => <span className={styles.name}>{b.name}</span> },
    { header: 'Contact', cell: (b) => `${b.contact_email}${b.contact_phone ? ` · ${b.contact_phone}` : ''}` },
    { header: 'Briefs', cell: (b) => `${b.brief_count} brief${b.brief_count === 1 ? '' : 's'}` },
    {
      header: 'Pending',
      cell: (b) =>
        b.pending_count > 0 ? (
          <span className={styles.pendingBadge}>{b.pending_count} pending</span>
        ) : (
          <span className={styles.muted}>None</span>
        ),
    },
    {
      header: 'Approvals',
      cell: (b) =>
        b.awaiting_review_count > 0 ? (
          <span className={styles.pendingBadge}>{b.awaiting_review_count} awaiting</span>
        ) : (
          <span className={styles.muted}>None</span>
        ),
    },
    { header: 'Last login', cell: (b) => (b.last_sign_in_at ? formatDate(b.last_sign_in_at) : 'Never') },
    { header: 'Status', cell: (b) => <StatusPill status={b.status} /> },
    {
      header: 'Action',
      cell: (b) => (
        <Button variant="ghost" size="small" href={`${ROUTES.admin.brands}/${b.id}`}>
          Open
        </Button>
      ),
    },
  ];

  return (
    <div>
      <div className={styles.sectionHead}>
        <p className={styles.sectionTitle}>
          {brands.length} brand{brands.length === 1 ? '' : 's'}
        </p>
        <Button href={`${ROUTES.admin.brands}/new`} size="small">
          New brand
        </Button>
      </div>
      <DataTable columns={columns} rows={brands} emptyLabel="No brands yet." />
    </div>
  );
}
