'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import { useConfirm } from '@/components/shared/useConfirm';
import { inviteCreator } from '@/app/actions/admin-creator';
import { toast } from '@/lib/toast';
import { useUrlState } from '@/lib/useUrlState';
import DataTable, { type Column } from '@/components/shared/DataTable';
import SocialHandleList from '@/components/admin/SocialHandleList';
import StatusPill from '@/components/shared/StatusPill';
import Link from 'next/link';
import Button from '@/components/shared/Button';
import { languageLabel } from '@/lib/languages';
import { formatDate } from '@/lib/utils';
import { formatFollowers } from '@/lib/sampleLinks';
import { ROUTES } from '@/lib/routes';
import FollowersRange, { inFollowerBand, FOLLOWER_STEPS } from '@/components/shared/FollowersRange';
import type { CreatorRow } from '@/lib/data/admin';
import type { Category } from '@/lib/types';
import styles from './admin.module.css';

type StatusFilter = 'all' | 'approved' | 'rejected';
type LoginFilter = 'all' | 'active' | 'invited' | 'not_invited' | 'no_email';

/** Where a creator is with their login: imported creators (migration 0044)
 *  start with none. */
function loginState(c: CreatorRow): Exclude<LoginFilter, 'all'> {
  if (c.password_set_at) return 'active';
  if (c.auth_user_id) return 'invited';
  return c.email ? 'not_invited' : 'no_email';
}

const LOGIN_LABEL: Record<Exclude<LoginFilter, 'all'>, string> = {
  active: 'Active',
  invited: 'Invited',
  not_invited: 'Not invited',
  no_email: 'No email',
};

/** Approved and rejected creators together, one filterable list — replaces
 *  the separate Approved/Rejected pages (ApprovedCreators.tsx and
 *  ArchivedCreators.tsx, since deleted — this merged view is the only one
 *  left). Applications (applied/in_review) stay their own page — reviewing
 *  a new applicant is a different task from browsing who's already on the
 *  roster. */
export default function AllCreators({ rows, categories }: { rows: CreatorRow[]; categories: Category[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  // In the address (filters and page), so Back from a creator's page lands
  // on the same list, on the same page.
  const DEFAULTS = { status: 'approved', category: 'all', q: '', language: 'all', fmin: '0', fmax: String(FOLLOWER_STEPS.length - 1), login: 'all', page: '1' };
  const [filters, setFilters] = useUrlState(DEFAULTS);
  const PER_PAGE = 10;
  const page = Math.max(1, Number(filters.page) || 1);
  const loginFilter = filters.login as LoginFilter;
  const statusFilter = (['approved', 'rejected', 'all'].includes(filters.status) ? filters.status : 'approved') as StatusFilter;
  const categoryId = filters.category;
  const language = filters.language;
  const fmin = Number(filters.fmin) || 0;
  const fmax = Number.isFinite(Number(filters.fmax)) ? Number(filters.fmax) : FOLLOWER_STEPS.length - 1;
  const anyFollowers = fmin === 0 && fmax === FOLLOWER_STEPS.length - 1;
  // The search box updates as you type; the address catches up a moment later.
  const [query, setQueryText] = useState(filters.q);
  const searchTimer = useRef<number | undefined>(undefined);
  const setQuery = (value: string) => {
    setQueryText(value);
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => setFilters({ q: value, page: '1' }), 300);
  };
  // Any filter change goes back to page 1.
  const setStatusFilter = (value: StatusFilter) => setFilters({ status: value, page: '1' });
  const setCategoryId = (value: string) => setFilters({ category: value, page: '1' });
  const setLanguage = (value: string) => setFilters({ language: value, page: '1' });
  const setBand = (min: number, max: number) => setFilters({ fmin: String(min), fmax: String(max), page: '1' });
  const filtered =
    statusFilter !== 'approved' || categoryId !== 'all' || language !== 'all' || !anyFollowers || query.trim() !== '' || loginFilter !== 'all';
  const [inviting, startInviting] = useTransition();

  const decided = useMemo(() => rows.filter((c) => c.status === 'approved' || c.status === 'rejected'), [rows]);

  const sortIndex = useMemo(() => new Map(categories.map((c, i) => [c.id, i])), [categories]);

  const languages = useMemo(() => Array.from(new Set(decided.flatMap((c) => c.languages))).sort(), [decided]);
  const followersOf = (c: CreatorRow) => Math.max(0, ...c.social_profiles.map((p) => p.follower_count ?? 0));

  const visible = useMemo(() => {
    let filtered = statusFilter === 'all' ? decided : decided.filter((c) => c.status === statusFilter);
    if (categoryId !== 'all') filtered = filtered.filter((c) => c.categories.some((cat) => cat.id === categoryId));
    if (language !== 'all') filtered = filtered.filter((c) => c.languages.includes(language));
    if (!anyFollowers) filtered = filtered.filter((c) => inFollowerBand(followersOf(c), fmin, fmax));
    if (loginFilter !== 'all') filtered = filtered.filter((c) => loginState(c) === loginFilter);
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
  }, [decided, statusFilter, categoryId, language, fmin, fmax, anyFollowers, query, loginFilter, sortIndex, categories.length]);
  const pages = Math.max(1, Math.ceil(visible.length / PER_PAGE));
  const current = Math.min(page, pages);
  const shown = visible.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  // Approved, with an email, never invited: these can be invited in one go.
  const invitable = visible.filter((c) => c.status === 'approved' && loginState(c) === 'not_invited');
  const inviteAll = () =>
    confirm(
      {
        title: `Invite ${invitable.length} creator${invitable.length === 1 ? '' : 's'}?`,
        message: 'Each gets an email with a link to set a password and open their creator portal. This takes a few seconds per creator.',
        confirmLabel: `Send ${invitable.length} invite${invitable.length === 1 ? '' : 's'}`,
      },
      () =>
        startInviting(async () => {
          let sent = 0;
          const failed: string[] = [];
          for (const c of invitable) {
            try {
              const result = await inviteCreator(c.id);
              if (result.ok) sent += 1;
              else failed.push(`${c.full_name}: ${result.message}`);
            } catch {
              failed.push(`${c.full_name}: the connection dropped`);
            }
          }
          if (failed.length === 0) toast.success(`Invited ${sent} creator${sent === 1 ? '' : 's'}`);
          else toast.warning(`Invited ${sent}, ${failed.length} didn’t go`, failed.slice(0, 3).join(' · '));
        })
    );

  const columns: Column<CreatorRow>[] = [
    {
      header: 'Creator',
      cell: (c) => (
        <span>
          <Link href={`${ROUTES.admin.creators}/${c.id}`} className={styles.name}>
            {c.full_name}
          </Link>
          <div className={styles.muted}>{[c.city, c.categories[0]?.label].filter(Boolean).join(' · ')}</div>
        </span>
      ),
    },
    {
      header: 'Followers',
      cell: (c) => (followersOf(c) ? formatFollowers(followersOf(c)) : <span className={styles.muted}>Not given</span>),
    },
    { header: 'Status', cell: (c) => <StatusPill status={c.status} /> },
    { header: 'Login', cell: (c) => <span className={loginState(c) === 'active' ? undefined : styles.muted}>{LOGIN_LABEL[loginState(c)]}</span> },
    { header: 'Decided', cell: (c) => (c.reviewed_at ? formatDate(c.reviewed_at) : <span className={styles.muted}>Imported</span>) },
    {
      header: 'Action',
      cell: (c) => (
        <div className={styles.actions}>
          <Button variant="ghost" size="small" href={`${ROUTES.admin.creators}/${c.id}`}>
            Profile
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
          className={`${styles.filterSelect} ${styles.filterSearch}`}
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

        <FollowersRange min={fmin} max={fmax} onChange={setBand} />

        <select
          className={styles.filterSelect}
          value={loginFilter}
          onChange={(e) => setFilters({ login: e.target.value, page: '1' })}
          aria-label="Login"
        >
          <option value="all">Any login</option>
          <option value="active">Logged in before</option>
          <option value="invited">Invited, not logged in yet</option>
          <option value="not_invited">Not invited yet</option>
          <option value="no_email">No email on file</option>
        </select>
      </div>
      <p className={styles.resultCount} aria-live="polite">
        {visible.length} creator{visible.length === 1 ? '' : 's'}
        {invitable.length > 0 && (
          <Button size="small" variant="secondary" onClick={inviteAll} disabled={inviting}>
            {inviting ? 'Sending invites' : `Invite ${invitable.length} not invited yet`}
          </Button>
        )}
        {filtered && (
          <button
            type="button"
            className={styles.clearFilters}
            onClick={() => {
              setQueryText('');
              setFilters(DEFAULTS);
            }}
          >
            Clear filters
          </button>
        )}
      </p>

      {confirmDialog}
      <DataTable
        columns={columns}
        rows={shown}
        expandedId={expandedId}
        onToggleExpand={(id) => setExpandedId(expandedId === id ? null : id)}
        emptyLabel={filtered ? 'No creators match these filters. Clear a filter to see more.' : 'No creators decided on yet. New applicants are under Applications.'}
        renderExpanded={(c) => (
          <div className={styles.expandBody}>
            <div>
              <p className={styles.detailLabel}>Contact</p>
              <p className={styles.detailValue}>
                {[c.email, c.phone, c.city].filter(Boolean).join(' · ') || 'No contact details yet'}
              </p>
            </div>
            <div>
              <p className={styles.detailLabel}>Categories</p>
              <p className={styles.detailValue}>{c.categories.map((cat) => cat.label).join(', ') || 'None'}</p>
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
      {visible.length > PER_PAGE && (
        <nav className={styles.pager} aria-label="Pages">
          <span className={styles.muted}>
            {(current - 1) * PER_PAGE + 1}–{Math.min(current * PER_PAGE, visible.length)} of {visible.length}
          </span>
          <span className={styles.pagerButtons}>
            <Button variant="ghost" size="small" disabled={current <= 1} onClick={() => setFilters({ page: String(current - 1) })}>
              Prev
            </Button>
            <span className={styles.muted}>
              Page {current} of {pages}
            </span>
            <Button variant="ghost" size="small" disabled={current >= pages} onClick={() => setFilters({ page: String(current + 1) })}>
              Next
            </Button>
          </span>
        </nav>
      )}
    </div>
  );
}
