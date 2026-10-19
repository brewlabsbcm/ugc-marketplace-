'use client';

import { useMemo, useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import { addApplicantToShortlist, declineApplicant } from '@/app/actions/brief';
import type { AdminApplicationRow } from '@/lib/data/brief';
import { formatDate } from '@/lib/utils';
import styles from './admin.module.css';

/**
 * Every creator's self-serve application to an open brief (migration 0025),
 * across every brief — the cross-brief counterpart to the per-brief
 * Applications card that used to live on BriefForm. Add-to-shortlist
 * reuses the exact same path admin's manual shortlist picker goes through
 * (addApplicantToShortlist → replaceShortlist), so everything downstream
 * — MOU, shipping, deliverables, payment — is the existing journey,
 * unmodified.
 */
export default function AdminApprovalsList({ applications }: { applications: AdminApplicationRow[] }) {
  const [list, setList] = useState(applications);
  const [brandFilter, setBrandFilter] = useState('all');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const brands = useMemo(() => {
    const seen = new Map<string, string>();
    for (const a of list) seen.set(a.brandId, a.brandName);
    return Array.from(seen.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [list]);

  const visible = useMemo(
    () => list.filter((a) => brandFilter === 'all' || a.brandId === brandFilter),
    [list, brandFilter]
  );

  const dismiss = (id: string) => setList((prev) => prev.filter((a) => a.id !== id));

  const shortlistApplication = (a: AdminApplicationRow) => {
    setError('');
    startTransition(async () => {
      const result = await addApplicantToShortlist(a.id, a.briefId, a.creatorId, a.brandId);
      if (!result.ok) setError(result.message);
      else dismiss(a.id);
    });
  };

  const declineApplication = (a: AdminApplicationRow) => {
    setError('');
    startTransition(async () => {
      const result = await declineApplicant(a.id, a.briefId, a.brandId);
      if (!result.ok) setError(result.message);
      else dismiss(a.id);
    });
  };

  if (list.length === 0) {
    return (
      <div className={styles.queueEmpty}>
        <p className={styles.name}>Nothing to approve right now.</p>
        <p className={styles.muted}>Every self-serve application has been shortlisted or declined.</p>
      </div>
    );
  }

  return (
    <div>
      <div className={styles.queueHead}>
        <div className={styles.queueCounts}>
          <span className={styles.pendingBadge}>{list.length} pending</span>
        </div>
        <div className={styles.filterBar} style={{ marginBottom: 0 }}>
          <select className={styles.filterSelect} value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)}>
            <option value="all">All brands</option>
            {brands.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <p className={styles.queueError}>{error}</p>}
      {visible.length === 0 && <p className={styles.muted}>Nothing matches this filter.</p>}

      {visible.map((a) => (
        <div key={a.id} className={styles.queueRow}>
          <div className={styles.queueRowHead}>
            <span className={styles.name}>{a.creatorName}</span>
            <span className={styles.queueBrand}>
              {a.brandName} · {a.briefTitle}
            </span>
            <span className={styles.muted}>{formatDate(a.appliedAt)}</span>
          </div>
          <p className={styles.journeyStatusText}>{a.message || 'No message'}</p>

          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <Button variant="secondary" size="small" disabled={isPending} onClick={() => declineApplication(a)}>
              Decline
            </Button>
            <Button variant="primary" size="small" disabled={isPending} onClick={() => shortlistApplication(a)}>
              Add to shortlist
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
