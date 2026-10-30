import DataTable, { type Column } from '@/components/shared/DataTable';
import Button from '@/components/shared/Button';
import BriefStatusPill from './BriefStatusPill';
import { formatDate } from '@/lib/utils';
import type { BriefRow } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

export default function BriefList({ brandId, briefs }: { brandId: string; briefs: BriefRow[] }) {
  const base = `${ROUTES.admin.brands}/${brandId}/briefs`;

  const columns: Column<BriefRow>[] = [
    { header: 'Title', cell: (b) => <span className={styles.name}>{b.title}</span> },
    { header: 'Status', cell: (b) => <BriefStatusPill brief={b} acceptedCount={b.accepted_count} /> },
    { header: 'Shortlist', cell: (b) => `${b.shortlist_count} creator${b.shortlist_count === 1 ? '' : 's'}` },
    {
      header: 'Progress',
      cell: (b) =>
        b.accepted_count === 0 ? (
          <span className={styles.muted}>No creators accepted yet</span>
        ) : (
          <div>
            <span>
              {b.completed_count}/{b.accepted_count} completed
            </span>
            {(b.in_review_count > 0 || b.awaiting_creator_count > 0) && (
              <div className={styles.muted}>
                {b.in_review_count} in review · {b.awaiting_creator_count} awaiting creator
              </div>
            )}
          </div>
        ),
    },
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
        <Button href={`${ROUTES.admin.briefs}/new?brand=${brandId}`} size="small">
          New brief
        </Button>
      </div>
      <DataTable columns={columns} rows={briefs} emptyLabel="No briefs for this brand yet." />
    </div>
  );
}
