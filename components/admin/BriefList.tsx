import DataTable, { type Column } from '@/components/shared/DataTable';
import StatusPill from '@/components/shared/StatusPill';
import Button from '@/components/shared/Button';
import { formatDate } from '@/lib/utils';
import type { BriefRow } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

export default function BriefList({ briefs }: { briefs: BriefRow[] }) {
  const columns: Column<BriefRow>[] = [
    { header: 'Title', cell: (b) => <span className={styles.name}>{b.title}</span> },
    { header: 'Client', cell: (b) => `${b.client_name} · ${b.client_email}` },
    { header: 'Shortlist', cell: (b) => `${b.creator_count} creator${b.creator_count === 1 ? '' : 's'}` },
    { header: 'Status', cell: (b) => <StatusPill status={b.status} /> },
    { header: 'Created', cell: (b) => formatDate(b.created_at) },
    {
      header: 'Action',
      cell: (b) => (
        <Button variant="ghost" size="small" href={`${ROUTES.admin.briefs}/${b.id}`}>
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
        <Button href={`${ROUTES.admin.briefs}/new`} size="small">
          New brief
        </Button>
      </div>
      <DataTable columns={columns} rows={briefs} emptyLabel="No briefs yet." />
    </div>
  );
}
