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
import { CreatorDetail } from './BrandBriefParts';
import type { BrandCreatorProfile } from '@/lib/data/brandCreators';
import { samplePreview } from '@/lib/sampleLinks';
import { toast } from '@/lib/toast';

function ApprovalCard({ approval, profile }: { approval: BrandApprovalView; profile?: BrandCreatorProfile }) {
  const isCreator = approval.stageLabel === 'Creator';
  const [showProfile, setShowProfile] = useState(isCreator && approval.status === 'pending');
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
        <span className={styles.name}>{isCreator ? approval.creatorName : approval.stageLabel}</span>
        {approval.status === 'pending' && (
          <StatusPill status="pending" tone="warning" label="Needs your approval" />
        )}
        {approval.status === 'approved' && (
          <StatusPill status="approved" tone="success" label={`Approved ${formatDate(approval.respondedAt!)}`} />
        )}
        {approval.status === 'changes_requested' && (
          <StatusPill status="changes_requested" tone="danger" label={isCreator ? 'Declined' : 'Changes requested'} />
        )}
      </div>

      <div className={styles.approvalBody}>
        <p className={styles.approvalBrief}>
          {isCreator ? `BCN suggests ${approval.creatorName} for ${approval.briefTitle}` : `${approval.briefTitle} · ${approval.creatorName}`}
        </p>

        {approval.details && (
          <p className={`${styles.meta} u-mt-3`}>
            {approval.details}
          </p>
        )}
        {isCreator && profile && (
          <>
            <button type="button" className={styles.textButton} onClick={() => setShowProfile((v) => !v)} aria-expanded={showProfile}>
              {showProfile ? 'Hide profile' : 'See profile'}
            </button>
            {showProfile && <CreatorDetail creator={profile} />}
          </>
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
              placeholder={isCreator ? 'A note for BCN, if you like.' : 'What should change? (Needed to ask for changes. Optional when approving.)'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={isPending}
            />
            {error && <p className={styles.authNoteError}>{error}</p>}
            <div className={styles.actions}>
              <Button variant="primary" size="small" disabled={isPending} onClick={() =>
                  confirm(
                    {
                      title: isCreator ? `Approve ${approval.creatorName}?` : `Approve this ${approval.stageLabel.toLowerCase()}?`,
                      message: isCreator
                        ? `BCN is told you're happy with ${approval.creatorName} for ${approval.briefTitle}, and carries on with them.${note.trim() ? ' Your note goes with it.' : ''}`
                        : `BCN is told you're happy with ${approval.creatorName}'s ${approval.stageLabel.toLowerCase()} for ${approval.briefTitle}, and the work goes ahead.${note.trim() ? ' Your note goes with it.' : ''}`,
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
                disabled={isPending || (!isCreator && !note.trim())}
                onClick={() =>
                  confirm(
                    {
                      title: isCreator ? `Decline ${approval.creatorName}?` : 'Ask for changes?',
                      message: isCreator
                        ? `BCN is told${note.trim() ? ` ("${note.trim()}")` : ''} and suggests someone else. ${approval.creatorName} isn't told why.`
                        : `BCN gets your note ("${note.trim()}") and comes back with a new version.`,
                      confirmLabel: isCreator ? 'Decline' : 'Ask for changes',
                    },
                    () => respond('changes_requested')
                  )
                }
              >
                {isCreator ? 'Decline' : 'Ask for changes'}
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

export default function BrandApprovals({ approvals: all, profiles }: { approvals: BrandApprovalView[]; profiles: Record<string, BrandCreatorProfile> }) {
  // BCN's approval is the only gate on a video now: a brand sees videos on the brief and comments there.
  const approvals = all.filter((a) => !a.stageLabel.toLowerCase().startsWith('video'));
  if (approvals.length === 0) {
    return (
      <p className={styles.empty}>
        Nothing needs your approval right now. When BCN suggests creators for one of your briefs and wants your say, they show up here.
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
            <ApprovalCard key={a.id} approval={a} profile={profiles[a.creatorId]} />
          ))}
        </div>
      )}

      {resolved.length > 0 && (
        <div className={styles.section} style={{ marginTop: pending.length > 0 ? '2rem' : 0 }}>
          <p className={styles.sectionTitle}>Previously responded</p>
          <div className={styles.briefList}>
            {resolved.map((a) => (
              <ApprovalCard key={a.id} approval={a} profile={profiles[a.creatorId]} />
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
export function VideoInPlace({ url }: { url: string }) {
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
