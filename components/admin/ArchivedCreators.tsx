'use client';

import { useMemo, useState, useTransition } from 'react';
import DataTable, { type Column } from '@/components/shared/DataTable';
import SocialHandleList from '@/components/admin/SocialHandleList';
import Button from '@/components/shared/Button';
import { reviewCreator } from '@/app/actions/review';
import { languageLabel } from '@/lib/languages';
import { formatDate } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import type { CreatorRow } from '@/lib/data/admin';
import styles from './admin.module.css';

/** Rejected creators, kept and visible rather than deleted. */
export default function ArchivedCreators({ rows }: { rows: CreatorRow[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const restore = (id: string) => {
    setError('');
    startTransition(async () => {
      const result = await reviewCreator(id, 'approved');
      if (!result.ok) setError(result.message);
    });
  };

  const archived = useMemo(
    () =>
      rows
        .filter((c) => c.status === 'rejected')
        .sort((a, b) => (b.reviewed_at ?? b.created_at).localeCompare(a.reviewed_at ?? a.created_at)),
    [rows]
  );

  const columns: Column<CreatorRow>[] = [
    { header: 'Creator', cell: (c) => <span className={styles.name}>{c.full_name}</span> },
    { header: 'Category', cell: (c) => c.categories.map((cat) => cat.label).join(', ') || 'None' },
    { header: 'Rejected', cell: (c) => (c.reviewed_at ? formatDate(c.reviewed_at) : '—') },
    {
      header: 'Action',
      cell: (c) => (
        <div className={styles.actions} onClick={(e) => e.stopPropagation()}>
          <Button variant="secondary" size="small" disabled={isPending} onClick={() => restore(c.id)}>
            Move to approved
          </Button>
          <Button variant="ghost" size="small" href={`${ROUTES.admin.creators}/${c.id}/edit`}>
            Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      {error && <p className={styles.queueError}>{error}</p>}

      <DataTable
        columns={columns}
        rows={archived}
        expandedId={expandedId}
        onToggleExpand={(id) => setExpandedId(expandedId === id ? null : id)}
        emptyLabel="Nothing archived yet."
        renderExpanded={(c) => (
          <div className={styles.expandBody}>
            <div>
              <p className={styles.detailLabel}>Contact</p>
              <p className={styles.detailValue}>
                {c.email} · {c.phone} · {c.city}
              </p>
            </div>
            <div>
              <p className={styles.detailLabel}>Languages</p>
              <p className={styles.detailValue}>{c.languages.map(languageLabel).join(', ') || 'None'}</p>
            </div>
            <div>
              <p className={styles.detailLabel}>Content styles</p>
              <p className={styles.detailValue}>{c.content_styles.join(', ') || 'None'}</p>
            </div>
            <div>
              <p className={styles.detailLabel}>Social profiles</p>
              <p className={styles.detailValue}>
                <SocialHandleList profiles={c.social_profiles} sampleLinks={c.sample_links} />
              </p>
            </div>
            <div>
              <p className={styles.detailLabel}>Sample links</p>
              <p className={styles.detailValue}>{c.sample_links.join(' · ') || 'None'}</p>
            </div>
          </div>
        )}
      />
    </div>
  );
}
