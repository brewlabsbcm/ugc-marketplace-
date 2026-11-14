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
import styles from './Offers.module.css';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const FORMAT: Record<string, string> = { reel: 'Reel', story: 'Story', static_post: 'Static post', youtube_short: 'YouTube Short', long_form_video: 'Long video', other: 'Video' };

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
  const [reason, setReason] = useState('');
  const total = offer.videos * offer.feePerVideo;
  const unit = (FORMAT[offer.formats[0] ?? ''] ?? 'video').toLowerCase();
  const waitingOnBcn = offer.state === 'countered';
  const mine = [...offer.history].reverse().find((o) => o.from_party === 'creator' && o.outcome === null);
  const canSuggest = offer.negotiable && !offer.final && !waitingOnBcn;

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
        {offer.videos} {unit}
        {offer.videos === 1 ? '' : 's'}
        {offer.deadline ? ` · videos due ${formatDate(offer.deadline)}` : ''}
        {offer.product ? ` · product: ${offer.product}` : ''}
      </p>

      {waitingOnBcn && mine ? (
        <>
          <div className={styles.eyebrow}>You suggested</div>
          <div className={styles.amount}>{inr(mine.videos * mine.fee_per_video)}</div>
          <p className={styles.meta}>
            {mine.videos} × {inr(mine.fee_per_video)} · BCN offered {inr(total)}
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
          <p className={styles.meta}>
            {offer.videos} × {inr(offer.feePerVideo)}
          </p>
          {offer.expiresAt && <p className={styles.deadline}>Answer by {formatDateTime(offer.expiresAt)}</p>}

          {!suggesting ? (
            <div className={styles.actions}>
              <Button
                disabled={isPending}
                onClick={() =>
                  confirm(
                    { title: `Accept ${inr(total)}?`, message: 'Your campaign agreement comes next. BCN then shares the script and ships the product.', confirmLabel: 'Accept' },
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
                onClick={() => confirm({ title: 'Decline this offer?', message: 'BCN is told. There’s no penalty, and it doesn’t affect future offers.', confirmLabel: 'Decline' }, () => run(() => declineOffer(offer.briefId)))}
              >
                Decline
              </Button>
            </div>
          ) : (
            <div className={styles.suggest}>
              <label className={styles.field}>
                <span>Your fee per {unit}</span>
                <input inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="₹" />
              </label>
              <label className={styles.field}>
                <span>Why (BCN reads this)</span>
                <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Two looks means two shoot days, and I add subtitles." />
              </label>
              <div className={styles.actions}>
                <Button disabled={isPending || !Number(fee.replace(/[^0-9]/g, '')) || reason.trim().length < 10} onClick={() => run(() => suggestFee({ briefId: offer.briefId, feePerVideo: fee, reason }))}>
                  Send to BCN
                </Button>
                <Button variant="ghost" onClick={() => setSuggesting(false)}>
                  Cancel
                </Button>
              </div>
              <p className={styles.meta}>BCN can accept, suggest another fee, or keep theirs as final. You can always still accept or decline.</p>
            </div>
          )}
          {!offer.negotiable && <p className={styles.meta}>This brief has a fixed fee: accept or decline.</p>}
          {offer.final && <p className={styles.meta}>This is final, so there’s no further counter-offer.</p>}
        </>
      )}

      {offer.history.length > 1 && (
        <details className={styles.history}>
          <summary>How it went</summary>
          <ul>
            {offer.history.map((o) => (
              <li key={o.id}>
                <StatusPill status={o.from_party === 'bcn' ? 'accepted' : 'pending'} tone={o.from_party === 'bcn' ? 'neutral' : 'info'} label={o.from_party === 'bcn' ? (o.is_final ? 'BCN, final' : 'BCN') : 'You'} />{' '}
                {o.videos} × {inr(o.fee_per_video)} · {formatDate(o.created_at)}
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
