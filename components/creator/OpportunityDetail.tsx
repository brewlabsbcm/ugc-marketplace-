'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { applyToOpportunity } from '@/app/actions/opportunity';
import { CONTENT_FORMAT_LABELS } from '@/lib/schemas/brief';
import { parseRupees } from '@/lib/schemas/campaign';
import { PLATFORM_LABELS } from '@/lib/options';
import { workText } from '@/lib/pieces';
import { formatDate, formatINR } from '@/lib/utils';
import type { OpportunityView } from '@/lib/data/opportunities';
import styles from './OpportunityDetail.module.css';
import creatorStyles from './creator.module.css';
import { toast } from '@/lib/toast';

const STATUS = {
  pending: 'You have applied.',
  shortlisted: 'You are shortlisted.',
  declined: 'You were not selected for this one.',
} as const;

/** One open brief: what it asks for, with the budget and how to apply beside it. */
export default function OpportunityDetail({ opportunity: o }: { opportunity: OpportunityView }) {
  const [status, setStatus] = useState(o.applicationStatus);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  // On a negotiable brief: apply at the budget, or name another price with a reason.
  const [suggest, setSuggest] = useState(false);
  const [fee, setFee] = useState('');
  const [reason, setReason] = useState('');
  const canSuggest = o.negotiable !== false && o.budget !== null;
  const price = parseRupees(fee);
  const ready = !suggest || (price !== null && price > 0 && reason.trim().length >= 10);
  const facts: [string, string | null | undefined][] = [
    ['You make', workText(o.work)],
    ['Due', o.deadline && formatDate(o.deadline)],
    ['Format', o.contentFormat?.map((f) => CONTENT_FORMAT_LABELS[f]).join(', ')],
    ['Platform', o.requiredPlatform?.map((p) => PLATFORM_LABELS[p]).join(', ')],
    ['Product', o.product && [o.product.details || 'BCN sends you the product', o.product.returnAfter ? 'returned after the shoot' : null].filter(Boolean).join(', ')],
  ];

  const apply = () => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => applyToOpportunity(o.briefId, undefined, suggest ? { fee, reason } : undefined));
      if (!result) return;
      if (!result.ok) setError(result.message);
      else setStatus('pending');
    });
  };

  return (
    <div className={styles.page}>
      <article className={styles.article}>
        <section className={styles.section}>
          <h2 className={styles.label}>The brief</h2>
          <p className={styles.body}>{o.message || 'BCN will share the details with you.'}</p>
        </section>
        {o.deliverables && (
          <section className={styles.section}>
            <h2 className={styles.label}>Notes on the deliverables</h2>
            <p className={styles.body}>{o.deliverables}</p>
          </section>
        )}
      </article>

      <aside className={styles.rail} aria-label="Budget and how to apply">
        <div className={styles.fee}>
          <span className={styles.label}>Budget</span>
          {o.budget !== null ? (
            <>
              <span className={styles.amount}>{formatINR(o.budget)}</span>
              <span className={styles.terms}>{o.negotiable === false ? 'Fixed' : 'Negotiable'}</span>
              {o.breakdown && (
                <dl className={styles.facts}>
                  <div>
                    <dt>Content</dt>
                    <dd>{formatINR(o.breakdown.content)}</dd>
                  </div>
                  {o.breakdown.adRights > 0 && (
                    <div>
                      <dt>Ad rights, {o.breakdown.adRightsMonths} month{o.breakdown.adRightsMonths === 1 ? '' : 's'}</dt>
                      <dd>{formatINR(o.breakdown.adRights)}</dd>
                    </div>
                  )}
                  {o.breakdown.posting > 0 && (
                    <div>
                      <dt>Posting on your page</dt>
                      <dd>{formatINR(o.breakdown.posting)}</dd>
                    </div>
                  )}
                </dl>
              )}
            </>
          ) : (
            <span className={styles.terms}>To be discussed</span>
          )}
        </div>

        <dl className={styles.facts}>
          {facts.map(
            ([label, value]) =>
              value && (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              )
          )}
        </dl>

        {error && <p className={creatorStyles.authNoteError}>{error}</p>}

        <div className={styles.cta}>
          {status ? (
            <>
              <p className={styles.applied}>{STATUS[status]}</p>
              {status === 'pending' && <p className={styles.nextNote}>If you are picked, the offer arrives under Offers and by email.</p>}
            </>
          ) : (
            <>
              {canSuggest && (
                <div className={styles.feeChoice}>
                  <label className={styles.feeOption}>
                    <input type="radio" name="fee" checked={!suggest} onChange={() => setSuggest(false)} />
                    <span>
                      <b>Apply at {formatINR(o.budget!)}</b>
                    </span>
                  </label>
                  <label className={styles.feeOption}>
                    <input type="radio" name="fee" checked={suggest} onChange={() => setSuggest(true)} />
                    <span>
                      <b>Suggest a different price</b>
                    </span>
                  </label>
                  {suggest && (
                    <div className={styles.feeFields}>
                      <label>
                        <span>Your price for {workText(o.work)} (₹)</span>
                        <input inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} />
                      </label>
                      {fee.trim() && price === null && <p className={creatorStyles.authNoteError}>Use a number, like 8,000.</p>}
                      <label>
                        <span>Reason</span>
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
                      title: suggest ? `Apply at ${formatINR(price ?? 0)}?` : 'Apply for this brief?',
                      message: 'BCN sees your profile and sample work. An application can’t be withdrawn.',
                      confirmLabel: 'Apply',
                    },
                    apply
                  )
                }
                disabled={isPending || !ready}
                block
              >
                {isPending ? 'Applying' : 'Apply'}
              </Button>
            </>
          )}
        </div>
      </aside>
      {confirmDialog}
    </div>
  );
}
