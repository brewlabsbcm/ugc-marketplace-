'use client';

import { useMemo, useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import CreatorJourney from './CreatorJourney';
import BriefApplicationsList from './BriefApplicationsList';
import { adminSetDecision, updateShortlist } from '@/app/actions/brief';
import type { CreatorRow } from '@/lib/data/admin';
import type { AdminApplicationRow, ShortlistEntry } from '@/lib/data/brief';
import type { Category, BriefDecision } from '@/lib/types';
import styles from './admin.module.css';

const DECISION_LABEL: Record<BriefDecision, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  rejected: 'Rejected',
};

/**
 * Who's on this brief, and every communication action for each of them —
 * send script, send to brand for approval, mark MOU/shipping/payment
 * received, etc. (all inside CreatorJourney). Split out from BriefForm's
 * own fields on purpose: picking a shortlist and editing a brief's title
 * aren't the same action, so they don't share one save button anymore.
 */
export default function BriefActions({
  briefId,
  brandId,
  briefTitle,
  shortlist,
  approvedCreators,
  categories,
  applications,
}: {
  briefId: string;
  brandId: string;
  briefTitle: string;
  shortlist: ShortlistEntry[];
  approvedCreators: CreatorRow[];
  categories: Category[];
  applications: AdminApplicationRow[];
}) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(shortlist.map((s) => s.creatorId)));
  const [decisions, setDecisions] = useState<Record<string, BriefDecision>>(
    Object.fromEntries(shortlist.map((s) => [s.creatorId, s.decision]))
  );
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSaving, startSaving] = useTransition();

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

  const saveShortlist = () => {
    setError('');
    setNotice('');
    startSaving(async () => {
      const result = await updateShortlist(briefId, brandId, briefTitle, Array.from(selectedIds));
      if (!result.ok) setError(result.message);
      else setNotice(result.message);
    });
  };

  const overrideDecision = (creatorId: string, decision: BriefDecision) => {
    setDecisions((prev) => ({ ...prev, [creatorId]: decision }));
    void adminSetDecision(briefId, creatorId, decision, brandId);
  };

  // The picker's decision override is local state until the page refreshes
  // — the journey below needs to reflect it live, not the stale prop value.
  const effectiveShortlist = useMemo(
    () => shortlist.map((s) => ({ ...s, decision: decisions[s.creatorId] ?? s.decision })),
    [shortlist, decisions]
  );

  return (
    <div>
      {error && <p className={styles.queueError}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk}>{notice}</p>}

      <BriefApplicationsList briefId={briefId} brandId={brandId} applications={applications} />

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

        <div className={styles.ctaBar} style={{ marginTop: '1rem' }}>
          <Button variant="primary" disabled={isSaving} onClick={saveShortlist}>
            {isSaving ? 'Saving' : 'Save shortlist'}
          </Button>
        </div>
      </div>

      <div className={styles.card}>
        <p className={styles.cardTitle}>
          Creator journey ({effectiveShortlist.filter((s) => s.decision === 'accepted').length})
        </p>
        <CreatorJourney shortlist={effectiveShortlist} brandId={brandId} briefId={briefId} />
      </div>
    </div>
  );
}
