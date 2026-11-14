'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import StatusPill from '@/components/shared/StatusPill';
import BrandAvatar from '@/components/shared/BrandAvatar';
import { applyToOpportunity } from '@/app/actions/opportunity';
import { CONTENT_FORMAT_LABELS } from '@/lib/schemas/brief';
import { PLATFORM_LABELS } from '@/lib/options';
import { formatDate, formatINR } from '@/lib/utils';
import type { OpportunityView } from '@/lib/data/opportunities';
import styles from './OpportunityDetail.module.css';
import creatorStyles from './creator.module.css';
import { toast } from '@/lib/toast';

export default function OpportunityDetail({ opportunity }: { opportunity: OpportunityView }) {
  const [status, setStatus] = useState(opportunity.applicationStatus);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  // On a negotiable brief: apply at the fee shown, or suggest another with a reason.
  const [suggest, setSuggest] = useState(false);
  const [fee, setFee] = useState('');
  const [reason, setReason] = useState('');
  const canSuggest = opportunity.negotiable !== false && opportunity.creatorPay !== null;
  const suggestionReady = Number(fee.replace(/[^0-9]/g, '')) > 0 && reason.trim().length >= 10;

  const apply = () => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => applyToOpportunity(opportunity.briefId, undefined, suggest ? { fee, reason } : undefined));
      if (!result) return;
      if (!result.ok) setError(result.message);
      else setStatus('pending');
    });
  };

  return (
    <div>
      <div className={styles.header}>
        <BrandAvatar name={opportunity.brandName} size={48} />
        <div>
          <p className={styles.brand}>{opportunity.brandName}</p>
          <h2 className={styles.title}>{opportunity.title}</h2>
        </div>
      </div>

      <div className={styles.badgeRow}>
        {opportunity.contentFormat?.map((f) => (
          <span key={f} className={styles.badge}>
            {CONTENT_FORMAT_LABELS[f]}
          </span>
        ))}
        {opportunity.requiredPlatform?.map((p) => (
          <span key={p} className={styles.badge}>
            {PLATFORM_LABELS[p]}
          </span>
        ))}
        {opportunity.deadline && <span className={styles.badge}>Due {formatDate(opportunity.deadline)}</span>}
      </div>

      <div className={styles.grid}>
        <div className={creatorStyles.section}>
          <p className={creatorStyles.sectionTitle}>Objectives</p>
          <p className={styles.body}>{opportunity.message || 'No further detail provided.'}</p>
        </div>

        <div className={creatorStyles.section}>
          <p className={creatorStyles.sectionTitle}>Deliverables</p>
          <p className={styles.body}>{opportunity.deliverables || 'Not set yet. BCN confirms it after you apply.'}</p>
        </div>

        <div className={styles.pairGrid}>
          <div className={creatorStyles.section}>
            <p className={creatorStyles.sectionTitle}>Compensation</p>
            <p className={styles.body}>
              {opportunity.creatorPay !== null ? `${formatINR(opportunity.creatorPay)} a video` : 'Discussed after shortlisting.'}
              {opportunity.creatorPay !== null && (opportunity.negotiable === false ? ' · fixed fee' : ' · you can suggest a different fee')}
            </p>
          </div>

          <div className={creatorStyles.section}>
            <p className={creatorStyles.sectionTitle}>Timeline</p>
            <p className={styles.body}>{opportunity.deadline ? formatDate(opportunity.deadline) : 'Flexible / TBD'}</p>
          </div>
        </div>
      </div>

      {error && <p className={creatorStyles.authNoteError}>{error}</p>}

      <div className={styles.ctaBar}>
        {status ? (
          <StatusPill
            status={status}
            label={
              status === 'pending'
                ? 'Applied'
                : status === 'shortlisted'
                  ? 'Shortlisted'
                  : 'Declined'
            }
          />
        ) : (
          <>
          {canSuggest && (
            <div className={styles.feeChoice}>
              <label className={styles.feeOption}>
                <input type="radio" name="fee" checked={!suggest} onChange={() => setSuggest(false)} />
                <span>
                  <b>Apply at {formatINR(opportunity.creatorPay!)} a video</b>
                  <span>If BCN picks you, the offer is ready to accept.</span>
                </span>
              </label>
              <label className={styles.feeOption}>
                <input type="radio" name="fee" checked={suggest} onChange={() => setSuggest(true)} />
                <span>
                  <b>Apply and suggest a different fee</b>
                  <span>Say why. BCN sees it next to your work.</span>
                </span>
              </label>
              {suggest && (
                <div className={styles.feeFields}>
                  <label>
                    <span>Your fee per video</span>
                    <input inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="₹" />
                  </label>
                  <label>
                    <span>Why (BCN reads this)</span>
                    <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. I shoot in two locations and add subtitles." />
                  </label>
                </div>
              )}
            </div>
          )}
          <Button
            variant="primary"
            onClick={() =>
              confirm(
                {
                  title: suggest ? `Apply and suggest ${formatINR(Number(fee.replace(/[^0-9]/g, '')) || 0)} a video?` : `Apply for ${opportunity.title}?`,
                  message: `BCN sees your profile and sample work for ${opportunity.brandName}'s brief. You can't withdraw an application once it's sent.`,
                  confirmLabel: 'Apply',
                },
                apply
              )
            }
            disabled={isPending || (suggest && !suggestionReady)}
            block
          >
            {isPending ? 'Applying…' : suggest ? 'Apply and suggest my fee' : 'Apply for this brief'}
          </Button>
          </>
        )}
        <p className={styles.nextNote}>
          {status === 'shortlisted'
            ? 'You are on this campaign. Open My work to see what to do next.'
            : status
              ? 'BCN reviews every application. If the brand picks you, this brief moves to My work and you will be asked to sign the agreement there.'
              : 'Applying is free. BCN reviews every application; if the brand picks you, the campaign appears under My work.'}
        </p>
      </div>
      {confirmDialog}
    </div>
  );
}
