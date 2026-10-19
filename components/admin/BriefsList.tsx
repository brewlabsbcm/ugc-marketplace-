import DataTable, { type Column } from '@/components/shared/DataTable';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { formatDate } from '@/lib/utils';
import type { BriefWithBrand } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

/** The flat "Campaigns" view — every brief across every brand, so admin can
 *  see what's active anywhere without opening each brand individually. */
export default function BriefsList({ briefs }: { briefs: BriefWithBrand[] }) {
  const columns: Column<BriefWithBrand>[] = [
    { header: 'Brand', cell: (b) => b.brandName },
    { header: 'Brief', cell: (b) => <span className={styles.name}>{b.title}</span> },
    {
      header: 'Status',
      cell: (b) =>
        b.origin === 'brand' && b.review_status !== 'approved' ? (
          <StatusPill status={b.review_status} />
        ) : b.shared_at ? (
          <span className={styles.muted}>{formatDate(b.shared_at)}</span>
        ) : (
          <span className={styles.pendingBadge}>Not shared</span>
        ),
    },
    { header: 'Shortlist', cell: (b) => `${b.shortlist_count} creator${b.shortlist_count === 1 ? '' : 's'}` },
    {
      header: 'Progress',
      cell: (b) =>
        b.accepted_count === 0 ? (
          <span className={styles.muted}>No creators accepted yet</span>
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
        <Button variant="ghost" size="small" href={`${ROUTES.admin.brands}/${b.brand_id}/briefs/${b.id}`}>
          Open
        </Button>
      ),
    },
  ];

  return (
    <div>
      <div className={styles.sectionHead}>
        <p className={styles.sectionTitle}>
          {briefs.length} brief{briefs.length === 1 ? '' : 's'}
        </p>
      </div>
      <DataTable columns={columns} rows={briefs} emptyLabel="No briefs yet — create one from a brand's page." />
    </div>
  );
}
