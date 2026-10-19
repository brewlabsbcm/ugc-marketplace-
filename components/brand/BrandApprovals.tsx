'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { respondToApproval } from '@/app/actions/approvals';
import { cx, formatDate } from '@/lib/utils';
import type { BrandApprovalView } from '@/lib/data/approvals';
import styles from './brand.module.css';

function ApprovalCard({ approval }: { approval: BrandApprovalView }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const respond = (decision: 'approved' | 'changes_requested') => {
    setError('');
    startTransition(async () => {
      const result = await respondToApproval(approval.id, decision, note);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <div className={cx(styles.briefCard, 'glass')}>
      <div className={styles.approvalHead}>
        <span className={styles.name}>{approval.stageLabel}</span>
        {approval.status === 'pending' && (
          <StatusPill status="pending" tone="warning" label="Needs your approval" />
        )}
        {approval.status === 'approved' && (
          <StatusPill status="approved" tone="success" label={`Approved ${formatDate(approval.respondedAt!)}`} />
        )}
        {approval.status === 'changes_requested' && (
          <StatusPill status="changes_requested" tone="danger" label="Changes requested" />
        )}
      </div>

      <div className={styles.approvalBody}>
        <p className={styles.approvalBrief}>
          {approval.briefTitle} &middot; {approval.creatorName}
        </p>

        {approval.details && (
          <p className={styles.meta} style={{ marginTop: '0.6rem' }}>
            {approval.details}
          </p>
        )}
        {approval.link && (
          <a href={approval.link} target="_blank" rel="noreferrer" className={styles.link}>
            View what BCN shared
          </a>
        )}

        {approval.status === 'pending' ? (
          <>
            <textarea
              className={styles.textarea}
              rows={2}
              placeholder="Note (required if requesting changes)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={isPending}
            />
            {error && <p className={styles.authNoteError}>{error}</p>}
            <div className={styles.actions}>
              <Button variant="primary" size="small" disabled={isPending} onClick={() => respond('approved')}>
                Approve
              </Button>
              <Button
                variant="danger"
                size="small"
                disabled={isPending || !note.trim()}
                onClick={() => respond('changes_requested')}
              >
                Request changes
              </Button>
            </div>
          </>
        ) : (
          approval.brandNote && (
            <p className={styles.meta} style={{ marginTop: '0.6rem' }}>
              Your note: &ldquo;{approval.brandNote}&rdquo;
            </p>
          )
        )}
      </div>
    </div>
  );
}

export default function BrandApprovals({ approvals }: { approvals: BrandApprovalView[] }) {
  if (approvals.length === 0) {
    return <p className={styles.empty}>Nothing needs your approval right now.</p>;
  }

  const pending = approvals.filter((a) => a.status === 'pending');
  const resolved = approvals.filter((a) => a.status !== 'pending');

  return (
    <div>
      {pending.length > 0 && (
        <div className={styles.briefList}>
          {pending.map((a) => (
            <ApprovalCard key={a.id} approval={a} />
          ))}
        </div>
      )}

      {resolved.length > 0 && (
        <div className={styles.section} style={{ marginTop: pending.length > 0 ? '2rem' : 0 }}>
          <p className={styles.sectionTitle}>Previously responded</p>
          <div className={styles.briefList}>
            {resolved.map((a) => (
              <ApprovalCard key={a.id} approval={a} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
