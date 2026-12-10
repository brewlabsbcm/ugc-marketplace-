'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { useConfirm } from '@/components/shared/useConfirm';
import { acceptOffer, declineOffer, suggestFee } from '@/app/actions/offer';
import { toast } from '@/lib/toast';
import { formatDate, formatDateTime } from '@/lib/utils';
import type { MyOffer } from '@/lib/data/creatorMoney';
import { parseRupees } from '@/lib/schemas/campaign';
import { offerWork, workSum, workText, workTotal } from '@/lib/pieces';
import styles from './Offers.module.css';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/**
 * One offer: the amount, what it's for, when to answer by, and three
 * answers. Accept; suggest a different fee with a reason (only on a
 * negotiable brief, and not on BCN's final offer); or decline, no penalty.
 * After a suggestion it waits on BCN, and the creator can still accept the
 * original instead.
 */
export default function OfferCard({ offer }: { offer: MyOffer }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirm, dialog] = useConfirm();
  const [suggesting, setSuggesting] = useState(false);
  const [fee, setFee] = useState('');
  const [staticFee, setStaticFee] = useState('');
  const [reason, setReason] = useState('');
  const total = workTotal(offer.work);
  const asked = { ...offer.work, feePerVideo: parseRupees(fee) ?? 0, feePerStatic: parseRupees(staticFee) ?? 0 };
  const askReady = (!asked.videos || asked.feePerVideo > 0) && (!asked.statics || asked.feePerStatic > 0);
  const waitingOnBcn = offer.state === 'countered';
  const mine = [...offer.history].reverse().find((o) => o.from_party === 'creator' && o.outcome === null);
  const askedBefore = offer.history.some((o) => o.from_party === 'creator' && o.outcome !== 'withdrawn' && o.outcome !== 'superseded');
  const canSuggest = offer.negotiable && !offer.final && !waitingOnBcn && !askedBefore;

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    startTransition(async () => {
      const r = await toast.action(fn);
      if (r?.ok) {
        setSuggesting(false);
        router.refresh();
      }
    });

  return (
    <article className={styles.card}>
      <div className={styles.from}>
        {offer.brandName} · {offer.campaignName}
      </div>
      <h2 className={styles.title}>{offer.briefTitle}</h2>
      <p className={styles.meta}>
        {workText(offer.work)}
        {offer.deadline ? ` · due ${formatDate(offer.deadline)}` : ''}
        {offer.product ? ` · product: ${offer.product}` : ''}
      </p>

      {waitingOnBcn && mine ? (
        <>
          <div className={styles.eyebrow}>You suggested</div>
          <div className={styles.amount}>{inr(workTotal(offerWork(mine)))}</div>
          <p className={styles.meta}>
            {workSum(offerWork(mine))} · BCN offered {inr(total)}
          </p>
          <p className={styles.waiting}>With BCN{offer.expiresAt ? ` · they answer by ${formatDateTime(offer.expiresAt)}` : ''}. You’ll get an email.</p>
          <div className={styles.actions}>
            <Button variant="secondary" disabled={isPending} onClick={() => run(() => acceptOffer(offer.briefId))}>
              Accept {inr(total)} instead
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className={styles.eyebrow}>{offer.final ? 'BCN’s final offer' : 'Offer'}</div>
          <div className={styles.amount}>{inr(total)}</div>
          <p className={styles.meta}>{workSum(offer.work)}</p>
          {offer.expiresAt && <p className={styles.deadline}>Answer by {formatDateTime(offer.expiresAt)}</p>}

          {!suggesting ? (
            <div className={styles.actions}>
              <Button
                disabled={isPending}
                onClick={() =>
                  confirm(
                    { title: `Accept ${inr(total)}?`, message: 'Your campaign agreement comes next.', confirmLabel: 'Accept' },
                    () => run(() => acceptOffer(offer.briefId))
                  )
                }
              >
                Accept {inr(total)}
              </Button>
              {canSuggest && (
                <Button variant="secondary" disabled={isPending} onClick={() => setSuggesting(true)}>
                  Suggest a fee
                </Button>
              )}
              <Button
                variant="ghost"
                disabled={isPending}
                onClick={() => confirm({ title: 'Decline this offer?', message: 'BCN is told. It does not affect future offers.', confirmLabel: 'Decline' }, () => run(() => declineOffer(offer.briefId)))}
              >
                Decline
              </Button>
            </div>
          ) : (
            <div className={styles.suggest}>
              {offer.work.videos > 0 && (
                <label className={styles.field}>
                  <span>Your fee per video (₹)</span>
                  <input inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} />
                </label>
              )}
              {offer.work.statics > 0 && (
                <label className={styles.field}>
                  <span>Your fee per static (₹)</span>
                  <input inputMode="numeric" value={staticFee} onChange={(e) => setStaticFee(e.target.value)} />
                </label>
              )}
              {askReady && <p className={styles.meta}>{inr(workTotal(asked))} in all</p>}
              <label className={styles.field}>
                <span>Reason</span>
                <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Two looks means two shoot days, and I add subtitles." />
              </label>
              <div className={styles.actions}>
                <Button disabled={isPending || !askReady || reason.trim().length < 10} onClick={() => run(() => suggestFee({ briefId: offer.briefId, ...(asked.videos ? { feePerVideo: fee } : {}), ...(asked.statics ? { feePerStatic: staticFee } : {}), reason }))}>
                  Send to BCN
                </Button>
                <Button variant="ghost" onClick={() => setSuggesting(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
          {!offer.negotiable && !offer.final && <p className={styles.meta}>The fee is fixed.</p>}
        </>
      )}

      {offer.history.length > 1 && (
        <details className={styles.history}>
          <summary>Earlier offers</summary>
          <ul>
            {offer.history.map((o) => (
              <li key={o.id}>
                <StatusPill status={o.from_party === 'bcn' ? 'accepted' : 'pending'} tone={o.from_party === 'bcn' ? 'neutral' : 'info'} label={o.from_party === 'bcn' ? (o.is_final ? 'BCN, final' : 'BCN') : 'You'} />{' '}
                {inr(workTotal(offerWork(o)))} · {formatDate(o.created_at)}
                {o.reason && <q>{o.reason}</q>}
              </li>
            ))}
          </ul>
        </details>
      )}
      <details className={styles.history}>
        <summary>The brief</summary>
        <p>{offer.brief}</p>
      </details>
      {dialog}
    </article>
  );
}
