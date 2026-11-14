'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { useConfirm } from '@/components/shared/useConfirm';
import { respondToApproval } from '@/app/actions/approvals';
import { cx, formatDate } from '@/lib/utils';
import type { BrandApprovalView } from '@/lib/data/approvals';
import styles from './brand.module.css';
import { safeHref } from '@/lib/safeUrl';
import { samplePreview } from '@/lib/sampleLinks';
import { toast } from '@/lib/toast';

function ApprovalCard({ approval }: { approval: BrandApprovalView }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const respond = (decision: 'approved' | 'changes_requested') => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => respondToApproval(approval.id, decision, note));
      if (!result) return;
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
          <p className={`${styles.meta} u-mt-3`}>
            {approval.details}
          </p>
        )}
        {approval.link && approval.stageLabel.toLowerCase().startsWith('video') && <VideoInPlace url={approval.link} />}
        {approval.link && (
          <a href={safeHref(approval.link)} target="_blank" rel="noreferrer" className={styles.link}>
            Open the {approval.stageLabel.toLowerCase().includes('script') ? 'script' : approval.stageLabel.toLowerCase().includes('video') ? 'video' : 'file'} &rarr;
          </a>
        )}

        {approval.status === 'pending' ? (
          <>
            <textarea
              className={styles.textarea}
              rows={2}
              placeholder="What should change? (Needed to ask for changes. Optional when approving.)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={isPending}
            />
            {error && <p className={styles.authNoteError}>{error}</p>}
            <div className={styles.actions}>
              <Button variant="primary" size="small" disabled={isPending} onClick={() =>
                  confirm(
                    {
                      title: `Approve this ${approval.stageLabel.toLowerCase()}?`,
                      message: `BCN is told you're happy with ${approval.creatorName}'s ${approval.stageLabel.toLowerCase()} for ${approval.briefTitle}, and the work goes ahead.${note.trim() ? ' Your note goes with it.' : ''}`,
                      confirmLabel: 'Approve',
                    },
                    () => respond('approved')
                  )
                }>
                Approve
              </Button>
              <Button
                variant="danger"
                size="small"
                disabled={isPending || !note.trim()}
                onClick={() =>
                  confirm(
                    {
                      title: 'Ask for changes?',
                      message: `BCN gets your note ("${note.trim()}") and comes back with a new version.`,
                      confirmLabel: 'Ask for changes',
                    },
                    () => respond('changes_requested')
                  )
                }
              >
                Ask for changes
              </Button>
            </div>
          </>
        ) : (
          approval.brandNote && (
            <p className={`${styles.meta} u-mt-3`}>
              Your note: &ldquo;{approval.brandNote}&rdquo;
            </p>
          )
        )}
      </div>
      {confirmDialog}
    </div>
  );
}

export default function BrandApprovals({ approvals }: { approvals: BrandApprovalView[] }) {
  if (approvals.length === 0) {
    return (
      <p className={styles.empty}>
        Nothing needs your approval right now. When BCN shares a script or video for one of your briefs, it shows up
        here.
      </p>
    );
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

/** The video the brand is approving, playing right here when its host
 *  allows it (Drive, YouTube, Instagram, a video file); otherwise the
 *  "Open the video" link below is the way in. Drive needs the file shared
 *  "anyone with the link". */
function VideoInPlace({ url }: { url: string }) {
  const preview = samplePreview(url);
  if (preview.kind === 'video') {
    return <video className={styles.sampleFrame} src={preview.src} controls playsInline preload="metadata" />;
  }
  if (preview.kind === 'embed') {
    return (
      <iframe
        className={styles.sampleFrame}
        data-shape={preview.shape}
        src={preview.src}
        title="The video to approve"
        loading="lazy"
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    );
  }
  return null;
}
