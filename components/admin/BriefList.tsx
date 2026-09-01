import DataTable, { type Column } from '@/components/shared/DataTable';
import Button from '@/components/shared/Button';
import { formatDate } from '@/lib/utils';
import type { BriefRow } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

export default function BriefList({ brandId, briefs }: { brandId: string; briefs: BriefRow[] }) {
  const base = `${ROUTES.admin.brands}/${brandId}/briefs`;

  const columns: Column<BriefRow>[] = [
    { header: 'Title', cell: (b) => <span className={styles.name}>{b.title}</span> },
    { header: 'Shortlist', cell: (b) => `${b.shortlist_count} creator${b.shortlist_count === 1 ? '' : 's'}` },
    { header: 'Created', cell: (b) => formatDate(b.created_at) },
    {
      header: 'Action',
      cell: (b) => (
        <Button variant="ghost" size="small" href={`${base}/${b.id}`}>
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
        <Button href={`${base}/new`} size="small">
          New brief
        </Button>
      </div>
      <DataTable columns={columns} rows={briefs} emptyLabel="No briefs for this brand yet." />
    </div>
  );
}
