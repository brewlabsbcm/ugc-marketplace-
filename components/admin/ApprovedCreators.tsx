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
import type { Category } from '@/lib/types';
import styles from './admin.module.css';

export default function ApprovedCreators({ rows, categories }: { rows: CreatorRow[]; categories: Category[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState('all');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const archive = (id: string) => {
    setError('');
    startTransition(async () => {
      const result = await reviewCreator(id, 'rejected');
      if (!result.ok) setError(result.message);
    });
  };

  const approved = useMemo(() => rows.filter((c) => c.status === 'approved'), [rows]);

  // Same list, same order as the application form (lib/data/options.ts) —
  // not derived from who happens to be approved right now, so a category
  // with zero approved creators still shows up as a real, selectable filter.
  const sortIndex = useMemo(() => new Map(categories.map((c, i) => [c.id, i])), [categories]);

  const visible = useMemo(() => {
    const filtered =
      categoryId === 'all' ? approved : approved.filter((c) => c.categories.some((cat) => cat.id === categoryId));
    // A creator can carry more than one category now — sorts by whichever
    // of theirs comes first in the canonical list.
    const indexOf = (c: CreatorRow) =>
      Math.min(categories.length, ...c.categories.map((cat) => sortIndex.get(cat.id) ?? categories.length));
    return [...filtered].sort((a, b) => indexOf(a) - indexOf(b) || a.full_name.localeCompare(b.full_name));
  }, [approved, categoryId, sortIndex, categories.length]);

  const columns: Column<CreatorRow>[] = [
    { header: 'Creator', cell: (c) => <span className={styles.name}>{c.full_name}</span> },
    { header: 'Category', cell: (c) => c.categories.map((cat) => cat.label).join(', ') || 'None' },
    { header: 'Approved', cell: (c) => (c.reviewed_at ? formatDate(c.reviewed_at) : '—') },
    {
      header: 'Sample links',
      cell: (c) => `${c.sample_links.length} link${c.sample_links.length === 1 ? '' : 's'}`,
    },
    {
      header: 'Action',
      cell: (c) => (
        <div className={styles.actions} onClick={(e) => e.stopPropagation()}>
          <Button variant="danger" size="small" disabled={isPending} onClick={() => archive(c.id)}>
            Move to archive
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
      <div className={styles.filterBar}>
        <label htmlFor="category-filter" className={styles.filterLabel}>
          Category
        </label>
        <select
          id="category-filter"
          className={styles.filterSelect}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          <option value="all">All ({approved.length})</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label} ({approved.filter((row) => row.categories.some((cat) => cat.id === c.id)).length})
            </option>
          ))}
        </select>
      </div>

      {error && <p className={styles.queueError}>{error}</p>}

      <DataTable
        columns={columns}
        rows={visible}
        expandedId={expandedId}
        onToggleExpand={(id) => setExpandedId(expandedId === id ? null : id)}
        emptyLabel="No approved creators yet."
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
