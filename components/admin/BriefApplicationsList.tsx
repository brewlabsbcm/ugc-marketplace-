'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import { addApplicantToShortlist, declineApplicant } from '@/app/actions/brief';
import type { AdminApplicationRow } from '@/lib/data/brief';
import { formatDate } from '@/lib/utils';
import styles from './admin.module.css';

/** Who's applied to THIS brief, specifically — replaces the old cross-brief
 *  /admin/approvals page (now gone). Living next to the shortlist picker it
 *  feeds into means admin never has to cross-reference which brief an
 *  application was even for. Renders nothing once the list is empty, same
 *  as any other "nothing pending" card. */
export default function BriefApplicationsList({
  briefId,
  brandId,
  applications,
}: {
  briefId: string;
  brandId: string;
  applications: AdminApplicationRow[];
}) {
  const [list, setList] = useState(applications);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const dismiss = (id: string) => setList((prev) => prev.filter((a) => a.id !== id));

  const shortlistApplication = (a: AdminApplicationRow) => {
    setError('');
    startTransition(async () => {
      const result = await addApplicantToShortlist(a.id, briefId, a.creatorId, brandId);
      if (!result.ok) setError(result.message);
      else dismiss(a.id);
    });
  };

  const declineApplication = (a: AdminApplicationRow) => {
    setError('');
    startTransition(async () => {
      const result = await declineApplicant(a.id, briefId, brandId);
      if (!result.ok) setError(result.message);
      else dismiss(a.id);
    });
  };

  if (list.length === 0) return null;

  return (
    <div className={styles.card}>
      <p className={styles.cardTitle}>Applications ({list.length})</p>
      {error && <p className={styles.queueError}>{error}</p>}

      {list.map((a) => (
        <div key={a.id} className={styles.queueRow}>
          <div className={styles.queueRowHead}>
            <span className={styles.name}>{a.creatorName}</span>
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
