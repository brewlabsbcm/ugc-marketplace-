'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import CreatorJourney from './CreatorJourney';
import {
  createBrief,
  updateBrief,
  deleteBrief,
  duplicateBrief,
  adminSetDecision,
  shareBriefWithBrand,
  type BriefFormInput,
} from '@/app/actions/brief';
import type { CreatorRow } from '@/lib/data/admin';
import type { ShortlistEntry } from '@/lib/data/brief';
import type { Category, BriefDecision } from '@/lib/types';
import { ROUTES } from '@/lib/routes';
import { formatDate } from '@/lib/utils';
import styles from './admin.module.css';

const DECISION_LABEL: Record<BriefDecision, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  rejected: 'Rejected',
};

export default function BriefForm({
  mode,
  brandId,
  briefId,
  initialValues,
  shortlist,
  approvedCreators,
  categories,
  sharedAt,
}: {
  mode: 'create' | 'edit';
  brandId: string;
  briefId?: string;
  initialValues?: { title: string; message: string; creatorIds: string[] };
  shortlist?: ShortlistEntry[];
  approvedCreators: CreatorRow[];
  categories: Category[];
  sharedAt?: string | null;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [message, setMessage] = useState(initialValues?.message ?? '');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(initialValues?.creatorIds ?? []));
  const [decisions, setDecisions] = useState<Record<string, BriefDecision>>(
    Object.fromEntries((shortlist ?? []).map((s) => [s.creatorId, s.decision]))
  );
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSaving, startSaving] = useTransition();
  const [isDeleting, startDeleting] = useTransition();
  const [isDuplicating, startDuplicating] = useTransition();
  const [isSharing, startSharing] = useTransition();

  const visibleCreators = useMemo(
    () =>
      categoryFilter === 'all'
        ? approvedCreators
        : approvedCreators.filter((c) => c.categories.some((cat) => cat.id === categoryFilter)),
    [approvedCreators, categoryFilter]
  );

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const save = () => {
    setError('');
    setNotice('');
    const input: BriefFormInput = { title, message, creatorIds: Array.from(selectedIds) };

    startSaving(async () => {
      if (mode === 'create') {
        const result = await createBrief(brandId, input);
        if (!result.ok) setError(result.message);
        else if (result.briefId) router.push(`${ROUTES.admin.brands}/${brandId}/briefs/${result.briefId}`);
        return;
      }

      const result = await updateBrief(briefId!, brandId, input);
      if (!result.ok) setError(result.message);
      else {
        setNotice(result.message);
        router.refresh();
      }
    });
  };

  const overrideDecision = (creatorId: string, decision: BriefDecision) => {
    if (!briefId) return;
    setDecisions((prev) => ({ ...prev, [creatorId]: decision }));
    void adminSetDecision(briefId, creatorId, decision, brandId);
  };

  const remove = () => {
    if (!briefId) return;
    if (!window.confirm(`Delete "${title}"? This removes its whole shortlist.`)) return;
    startDeleting(async () => {
      const result = await deleteBrief(briefId, brandId);
      if (!result.ok) setError(result.message);
      else router.push(`${ROUTES.admin.brands}/${brandId}`);
    });
  };

  const share = () => {
    if (!briefId) return;
    setError('');
    setNotice('');
    startSharing(async () => {
      const result = await shareBriefWithBrand(briefId, brandId);
      if (!result.ok) setError(result.message);
      else {
        setNotice(result.message);
        router.refresh();
      }
    });
  };

  const duplicate = () => {
    if (!briefId) return;
    setError('');
    setNotice('');
    startDuplicating(async () => {
      const result = await duplicateBrief(briefId, brandId);
      if (!result.ok) setError(result.message);
      else if (result.briefId) router.push(`${ROUTES.admin.brands}/${brandId}/briefs/${result.briefId}`);
    });
  };

  const isPending = isSaving || isDeleting || isDuplicating || isSharing;

  // The picker's decision override is local state until the page refreshes
  // — the journey below needs to reflect it live, not the stale prop value.
  const effectiveShortlist = useMemo(
    () => (shortlist ?? []).map((s) => ({ ...s, decision: decisions[s.creatorId] ?? s.decision })),
    [shortlist, decisions]
  );

  return (
    <div>
      {error && <p className={styles.queueError}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk}>{notice}</p>}

      <div className={styles.card}>
        <p className={styles.cardTitle}>Brief details</p>

        <div style={{ marginBottom: '1.4rem' }}>
          <FormField
            label="Brief title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={isPending}
          />
        </div>

        <label className={styles.filterLabel} htmlFor="brief-message">
          Message
        </label>
        <textarea
          id="brief-message"
          className={styles.textarea}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={isPending}
          rows={5}
          placeholder="A line or two of context for the brand — what this shortlist is for."
        />

        {mode === 'edit' && sharedAt && (
          <p className={styles.muted} style={{ marginTop: '1.4rem' }}>
            Shared with brand on {formatDate(sharedAt)}
          </p>
        )}

        <div className={styles.ctaBar} style={{ marginTop: mode === 'edit' && sharedAt ? '0.8rem' : '1.4rem' }}>
          <div className={styles.ctaGroup}>
            <Button variant="primary" disabled={isPending} onClick={save}>
              {mode === 'create' ? (isSaving ? 'Creating' : 'Create brief') : isSaving ? 'Saving' : 'Save changes'}
            </Button>
            <Button variant="ghost" href={`${ROUTES.admin.brands}/${brandId}`}>
              Back to brand
            </Button>
            {mode === 'edit' && !sharedAt && (
              <Button variant="secondary" disabled={isPending} onClick={share}>
                {isSharing ? 'Sharing' : 'Share with brand'}
              </Button>
            )}
            {mode === 'edit' && (
              <Button variant="secondary" disabled={isPending} onClick={duplicate}>
                {isDuplicating ? 'Duplicating' : 'Duplicate for a new round'}
              </Button>
            )}
          </div>

          {mode === 'edit' && (
            <div className={styles.ctaDanger}>
              <Button variant="danger" disabled={isPending} onClick={remove}>
                {isDeleting ? 'Deleting' : 'Delete brief'}
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.sectionHead}>
          <p className={styles.cardTitle} style={{ marginBottom: 0 }}>
            Shortlist ({selectedIds.size} selected)
          </p>
          <select
            className={styles.filterSelect}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.pickerList}>
          {visibleCreators.length === 0 && <p className={styles.muted}>No approved creators in this category.</p>}
          {visibleCreators.map((c) => (
            <label key={c.id} className={styles.pickerRow}>
              <input type="checkbox" checked={selectedIds.has(c.id)} onChange={() => toggle(c.id)} />
              <span className={styles.name}>{c.full_name}</span>
              <span className={styles.muted}>{c.categories.map((cat) => cat.label).join(', ') || 'None'}</span>
              {decisions[c.id] !== undefined && (
                <select
                  className={styles.filterSelect}
                  value={decisions[c.id]}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => overrideDecision(c.id, e.target.value as BriefDecision)}
                >
                  {Object.entries(DECISION_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </label>
          ))}
        </div>
      </div>

      {mode === 'edit' && (
        <div className={styles.card}>
          <p className={styles.cardTitle}>Creator journey</p>
          <CreatorJourney shortlist={effectiveShortlist} brandId={brandId} briefId={briefId!} />
        </div>
      )}
    </div>
  );
}
