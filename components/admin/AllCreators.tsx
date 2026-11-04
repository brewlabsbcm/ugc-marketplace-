'use client';

import { useMemo, useState } from 'react';
import DataTable, { type Column } from '@/components/shared/DataTable';
import SocialHandleList from '@/components/admin/SocialHandleList';
import StatusPill from '@/components/shared/StatusPill';
import Button from '@/components/shared/Button';
import { languageLabel } from '@/lib/languages';
import { formatDate } from '@/lib/utils';
import { formatFollowers } from '@/lib/sampleLinks';
import { ROUTES } from '@/lib/routes';
import type { CreatorRow } from '@/lib/data/admin';
import type { Category } from '@/lib/types';
import styles from './admin.module.css';

type StatusFilter = 'all' | 'approved' | 'rejected';

/** Approved and rejected creators together, one filterable list — replaces
 *  the separate Approved/Rejected pages (ApprovedCreators.tsx and
 *  ArchivedCreators.tsx, since deleted — this merged view is the only one
 *  left). Applications (applied/in_review) stay their own page — reviewing
 *  a new applicant is a different task from browsing who's already on the
 *  roster. */
export default function AllCreators({ rows, categories }: { rows: CreatorRow[]; categories: Category[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('approved');
  const [categoryId, setCategoryId] = useState('all');
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('all');
  const [minFollowers, setMinFollowers] = useState(0);

  const decided = useMemo(() => rows.filter((c) => c.status === 'approved' || c.status === 'rejected'), [rows]);

  const sortIndex = useMemo(() => new Map(categories.map((c, i) => [c.id, i])), [categories]);

  const languages = useMemo(() => Array.from(new Set(decided.flatMap((c) => c.languages))).sort(), [decided]);
  const followersOf = (c: CreatorRow) => Math.max(0, ...c.social_profiles.map((p) => p.follower_count ?? 0));

  const visible = useMemo(() => {
    let filtered = statusFilter === 'all' ? decided : decided.filter((c) => c.status === statusFilter);
    if (categoryId !== 'all') filtered = filtered.filter((c) => c.categories.some((cat) => cat.id === categoryId));
    if (language !== 'all') filtered = filtered.filter((c) => c.languages.includes(language));
    if (minFollowers > 0) filtered = filtered.filter((c) => followersOf(c) >= minFollowers);
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean).map((t) => t.replace(/^@/, ''));
    if (terms.length) {
      filtered = filtered.filter((c) => {
        const text = [c.full_name, c.email, c.city, ...c.social_profiles.map((p) => p.handle)].join(' ').toLowerCase();
        return terms.every((t) => text.includes(t));
      });
    }

    const indexOf = (c: CreatorRow) =>
      Math.min(categories.length, ...c.categories.map((cat) => sortIndex.get(cat.id) ?? categories.length));
    return [...filtered].sort((a, b) => indexOf(a) - indexOf(b) || a.full_name.localeCompare(b.full_name));
  }, [decided, statusFilter, categoryId, language, minFollowers, query, sortIndex, categories.length]);

  const columns: Column<CreatorRow>[] = [
    {
      header: 'Creator',
      cell: (c) => (
        <span>
          <span className={styles.name}>{c.full_name}</span>
          <div className={styles.muted}>{c.city}</div>
        </span>
      ),
    },
    { header: 'Category', cell: (c) => c.categories.map((cat) => cat.label).join(', ') || 'None' },
    {
      header: 'Followers',
      cell: (c) => (followersOf(c) ? formatFollowers(followersOf(c)) : <span className={styles.muted}>—</span>),
    },
    { header: 'Status', cell: (c) => <StatusPill status={c.status} /> },
    { header: 'Decided', cell: (c) => (c.reviewed_at ? formatDate(c.reviewed_at) : '—') },
    {
      header: 'Action',
      cell: (c) => (
        <div className={styles.actions} onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="small" href={`${ROUTES.admin.creators}/${c.id}`}>
            History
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
        <input
          type="search"
          className={styles.filterSelect}
          style={{ flex: '1 1 220px' }}
          placeholder="Search name, email, city or @handle"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search creators"
        />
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

        <select className={styles.filterSelect} value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
          <option value="all">Any language</option>
          {languages.map((l) => (
            <option key={l} value={l}>
              {languageLabel(l)}
            </option>
          ))}
        </select>

        <select
          className={styles.filterSelect}
          value={minFollowers}
          onChange={(e) => setMinFollowers(Number(e.target.value))}
          aria-label="Followers"
        >
          <option value={0}>Any followers</option>
          <option value={5000}>5K+</option>
          <option value={10000}>10K+</option>
          <option value={50000}>50K+</option>
          <option value={100000}>100K+</option>
        </select>
      </div>
      <p className={styles.muted} style={{ marginBottom: '0.8rem' }}>
        {visible.length} creator{visible.length === 1 ? '' : 's'}
      </p>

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
                {[c.email, c.phone, c.city].filter(Boolean).join(' · ') || 'No contact details yet'}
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
