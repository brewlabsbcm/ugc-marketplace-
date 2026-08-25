'use client';

import { useMemo, useState } from 'react';
import DataTable, { type Column } from '@/components/shared/DataTable';
import SocialHandleList from '@/components/admin/SocialHandleList';
import { languageLabel } from '@/lib/languages';
import { formatDate } from '@/lib/utils';
import type { CreatorRow } from '@/lib/data/admin';
import styles from './admin.module.css';

/** Rejected creators, kept and visible rather than deleted. Read only —
 *  no restore action, since nothing asked for reversing a rejection yet. */
export default function ArchivedCreators({ rows }: { rows: CreatorRow[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const archived = useMemo(
    () =>
      rows
        .filter((c) => c.status === 'rejected')
        .sort((a, b) => (b.reviewed_at ?? b.created_at).localeCompare(a.reviewed_at ?? a.created_at)),
    [rows]
  );

  const columns: Column<CreatorRow>[] = [
    { header: 'Creator', cell: (c) => <span className={styles.name}>{c.full_name}</span> },
    { header: 'Category', cell: (c) => c.category_label ?? 'None' },
    { header: 'Rejected', cell: (c) => (c.reviewed_at ? formatDate(c.reviewed_at) : '—') },
  ];

  return (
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
              <SocialHandleList profiles={c.social_profiles} />
            </p>
          </div>
          <div>
            <p className={styles.detailLabel}>Sample links</p>
            <p className={styles.detailValue}>{c.sample_links.join(' · ') || 'None'}</p>
          </div>
        </div>
      )}
    />
  );
}
