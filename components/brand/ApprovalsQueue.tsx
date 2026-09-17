'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import { submitDecision } from '@/app/actions/brand-portal';
import { languageLabel } from '@/lib/languages';
import { RATE_BAND_OPTIONS } from '@/lib/options';
import { cx } from '@/lib/utils';
import type { ShortlistEntry } from '@/lib/journeyStage';
import styles from './brand.module.css';

const RATE_BAND_LABEL: Record<string, string> = Object.fromEntries(
  RATE_BAND_OPTIONS.map((o) => [o.value, o.label])
);

export interface PendingApproval {
  briefId: string;
  briefTitle: string;
  creator: ShortlistEntry;
}

function ApprovalRow({ item, onDecided }: { item: PendingApproval; onDecided: () => void }) {
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const { creator } = item;

  const decide = (decision: 'accepted' | 'rejected') => {
    setError('');
    startTransition(async () => {
      const result = await submitDecision(item.briefId, creator.creatorId, decision);
      if (!result.ok) setError(result.message);
      else onDecided();
    });
  };

  return (
    <div className={cx(styles.creatorRow, styles.approvalCard, 'glass')}>
      <div className={styles.approvalHead}>
        <span className={styles.name}>{creator.fullName}</span>
        <span className={styles.approvalBrief}>{item.briefTitle}</span>
      </div>

      <div className={styles.creatorDetail} style={{ borderTop: 0, paddingTop: 0 }}>
        <p className={styles.meta}>{creator.categories.map((cat) => cat.label).join(', ') || 'No category'}</p>
        {creator.instagramHandle && (
          <a
            className={styles.link}
            href={`https://instagram.com/${creator.instagramHandle}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            @{creator.instagramHandle}
          </a>
        )}
        <p className={styles.meta}>{creator.contentStyles.join(', ') || 'No content styles listed'}</p>
        <p className={styles.meta}>{creator.languages.map(languageLabel).join(', ') || 'No languages listed'}</p>
        {creator.rateBand && <p className={styles.meta}>{RATE_BAND_LABEL[creator.rateBand] ?? creator.rateBand}</p>}
      </div>

      {error && <p className={styles.authNoteError} style={{ padding: '0 var(--space-4)' }}>{error}</p>}

      <div className={styles.creatorRowActions}>
        <Button variant="secondary" size="small" disabled={isPending} onClick={() => decide('accepted')}>
          Accept
        </Button>
        <Button variant="danger" size="small" disabled={isPending} onClick={() => decide('rejected')}>
          Reject
        </Button>
      </div>
    </div>
  );
}

/** Every shortlist decision still waiting on this brand, across every
 *  brief, in one place — the accept/reject CTA that used to live inline on
 *  the brief page (misleading there, since a brief is otherwise just a
 *  status view). A decided row drops out of the list immediately rather
 *  than waiting on a refetch, same pattern admin's action-required queue
 *  already uses. */
export default function ApprovalsQueue({ items }: { items: PendingApproval[] }) {
  const [list, setList] = useState(items);

  if (list.length === 0) {
    return <p className={styles.empty}>Nothing waiting on your decision right now.</p>;
  }

  const drop = (item: PendingApproval) => {
    setList((prev) => prev.filter((i) => !(i.briefId === item.briefId && i.creator.creatorId === item.creator.creatorId)));
  };

  return (
    <div className={styles.creatorList} style={{ maxWidth: 'var(--measure)', margin: '0 auto' }}>
      {list.map((item) => (
        <ApprovalRow key={`${item.briefId}-${item.creator.creatorId}`} item={item} onDecided={() => drop(item)} />
      ))}
    </div>
  );
}
