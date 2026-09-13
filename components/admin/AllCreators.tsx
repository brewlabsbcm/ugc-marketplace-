'use client';

import { useMemo, useState, useTransition } from 'react';
import DataTable, { type Column } from '@/components/shared/DataTable';
import SocialHandleList from '@/components/admin/SocialHandleList';
import StatusPill from '@/components/shared/StatusPill';
import Button from '@/components/shared/Button';
import { reviewCreator } from '@/app/actions/review';
import { languageLabel } from '@/lib/languages';
import { formatDate } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import type { CreatorRow } from '@/lib/data/admin';
import type { Category } from '@/lib/types';
import styles from './admin.module.css';

type StatusFilter = 'all' | 'approved' | 'rejected';

/** Approved and rejected creators together, one filterable list — replaces
 *  the separate Approved/Rejected pages (ApprovedCreators.tsx,
 *  ArchivedCreators.tsx are unchanged and still reachable directly, this
 *  is the merged view the nav now points at). Applications (applied/
 *  in_review) stay their own page — reviewing a new applicant is a
 *  different task from browsing who's already on the roster. */
export default function AllCreators({ rows, categories }: { rows: CreatorRow[]; categories: Category[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('approved');
  const [categoryId, setCategoryId] = useState('all');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const decided = useMemo(() => rows.filter((c) => c.status === 'approved' || c.status === 'rejected'), [rows]);

  const sortIndex = useMemo(() => new Map(categories.map((c, i) => [c.id, i])), [categories]);

  const visible = useMemo(() => {
    let filtered = statusFilter === 'all' ? decided : decided.filter((c) => c.status === statusFilter);
    if (categoryId !== 'all') filtered = filtered.filter((c) => c.categories.some((cat) => cat.id === categoryId));

    const indexOf = (c: CreatorRow) =>
      Math.min(categories.length, ...c.categories.map((cat) => sortIndex.get(cat.id) ?? categories.length));
    return [...filtered].sort((a, b) => indexOf(a) - indexOf(b) || a.full_name.localeCompare(b.full_name));
  }, [decided, statusFilter, categoryId, sortIndex, categories.length]);

  const setStatus = (id: string, status: 'approved' | 'rejected') => {
    setError('');
    startTransition(async () => {
      const result = await reviewCreator(id, status);
      if (!result.ok) setError(result.message);
    });
  };

  const columns: Column<CreatorRow>[] = [
    { header: 'Creator', cell: (c) => <span className={styles.name}>{c.full_name}</span> },
    { header: 'Category', cell: (c) => c.categories.map((cat) => cat.label).join(', ') || 'None' },
    { header: 'Status', cell: (c) => <StatusPill status={c.status} /> },
    { header: 'Decided', cell: (c) => (c.reviewed_at ? formatDate(c.reviewed_at) : '—') },
    {
      header: 'Action',
      cell: (c) => (
        <div className={styles.actions} onClick={(e) => e.stopPropagation()}>
          {c.status === 'approved' ? (
            <Button variant="danger" size="small" disabled={isPending} onClick={() => setStatus(c.id, 'rejected')}>
              Move to archive
            </Button>
          ) : (
            <Button variant="secondary" size="small" disabled={isPending} onClick={() => setStatus(c.id, 'approved')}>
              Move to approved
            </Button>
          )}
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
        <label htmlFor="status-filter" className={styles.filterLabel}>
          Status
        </label>
        <select
          id="status-filter"
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
        >
          <option value="approved">Approved ({decided.filter((c) => c.status === 'approved').length})</option>
          <option value="rejected">Rejected ({decided.filter((c) => c.status === 'rejected').length})</option>
          <option value="all">All ({decided.length})</option>
        </select>

        <label htmlFor="category-filter" className={styles.filterLabel}>
          Category
        </label>
        <select
          id="category-filter"
          className={styles.filterSelect}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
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
        emptyLabel="Nothing here."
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
