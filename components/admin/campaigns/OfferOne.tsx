'use client';

import { useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import SidePanel from '@/components/shared/SidePanel';
import { useConfirm } from '@/components/shared/useConfirm';
import CreatorPreview from '@/components/admin/CreatorPreview';
import { previewCreator } from '@/app/actions/admin-creator';
import { acceptApplication, sendOffers } from '@/app/actions/campaign';
import { toast } from '@/lib/toast';
import { parseRupees } from '@/lib/schemas/campaign';
import { briefWork, workSum, workText, workTotal, type PaidWork, type Work } from '@/lib/pieces';
import type { CreatorRow } from '@/lib/data/admin';
import type { BriefView, CreatorCard } from '@/lib/data/campaigns';
import styles from './campaigns.module.css';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const kfmt = (n: number | null) => (n == null ? '' : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 100) / 10}K` : String(n));

/**
 * A creator's name and handle that opens their profile and sample work in a
 * panel, without leaving the page. `actions` go in the panel's footer.
 */
export function CreatorName({ creator, message, actions }: { creator: CreatorCard; message?: string | null; actions?: (close: () => void) => ReactNode }) {
  const [row, setRow] = useState<CreatorRow | null>(null);
  const [loading, startLoading] = useTransition();
  const open = () =>
    startLoading(async () => {
      const found = await previewCreator(creator.id);
      if (found) setRow(found);
      else toast.error('Could not open the profile', 'Refresh and try again.');
    });
  return (
    <>
      <button type="button" className={styles.creatorLink} onClick={open} disabled={loading}>
        <span className={styles.name}>{creator.name}</span>
        <span className={styles.meta}>{[creator.instagram ? `@${creator.instagram}` : null, creator.followers != null ? kfmt(creator.followers) : null, creator.city].filter(Boolean).join(' · ') || 'View profile'}</span>
      </button>
      {row && <CreatorPreview creator={row} message={message} onClose={() => setRow(null)} actions={actions?.(() => setRow(null))} />}
    </>
  );
}

/** Fees for `work` that add up to `total` exactly where that is possible: whole rupees, statics rounded to the hundred. */
function split(total: number | null, w: Work): { fee: string; staticFee: string } {
  if (!total) return { fee: '', staticFee: '' };
  if (w.videos && !w.statics) return { fee: String(Math.floor(total / w.videos)), staticFee: '' };
  if (w.statics && !w.videos) return { fee: '', staticFee: String(Math.floor(total / w.statics)) };
  const each = Math.floor(total / (w.videos + w.statics));
  const startAt = each >= 500 ? Math.floor(each / 100) * 100 : each;
  // The nearest static fee at or under an even share that leaves whole rupees per video.
  for (let k = 0; k <= w.videos; k++) {
    const staticFee = startAt - k;
    const rest = total - w.statics * staticFee;
    if (staticFee >= 1 && rest >= w.videos && rest % w.videos === 0) return { fee: String(rest / w.videos), staticFee: String(staticFee) };
  }
  return { fee: String(Math.max(1, Math.floor((total - w.statics * Math.max(1, each)) / w.videos))), staticFee: String(Math.max(1, each)) };
}

const whole = (v: string) => (/^\d{1,2}$/.test(v.trim()) ? Number(v.trim()) : v.trim() === '' ? 0 : Number.NaN);

/**
 * One creator, one answer. From an application, at the price they applied at
 * the button is Accept: they are agreed at once. Change the numbers and it
 * becomes an offer they have 48 hours to answer. Also used to offer someone
 * again, or someone the brand approved.
 */
export function OfferOnePanel({
  view,
  creator,
  application,
  onClose,
}: {
  view: BriefView;
  creator: CreatorCard;
  /** From an application: its id and the price they applied at. */
  application?: { id: string; price: number | null; reason: string | null };
  onClose: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  const each = briefWork(view.brief);
  const price = application?.price ?? view.budget;
  const start = split(price, each);
  const [videos, setVideos] = useState(each.videos ? String(each.videos) : '0');
  const [statics, setStatics] = useState(each.statics ? String(each.statics) : '0');
  const [fee, setFee] = useState(start.fee);
  const [staticFee, setStaticFee] = useState(start.staticFee);

  const w: PaidWork = { videos: whole(videos), statics: whole(statics), feePerVideo: parseRupees(fee) ?? (fee.trim() ? Number.NaN : 0), feePerStatic: parseRupees(staticFee) ?? (staticFee.trim() ? Number.NaN : 0) };
  const problem =
    Number.isNaN(w.videos) || Number.isNaN(w.statics) || w.videos > 20 || w.statics > 20
      ? 'Use a number up to 20'
      : w.videos + w.statics === 0
        ? 'Add a video or a static'
        : Number.isNaN(w.feePerVideo) || Number.isNaN(w.feePerStatic)
          ? 'The fee must be a number'
          : (w.videos && w.feePerVideo < 1) || (w.statics && w.feePerStatic < 1)
            ? 'Set the fee for each'
            : null;
  const total = problem ? 0 : workTotal(w);
  const accepting = Boolean(application && application.price !== null && !problem && total === application.price);
  const full = view.slots.free === 0;
  const label = accepting ? `Accept ${inr(total)}` : `Send offer of ${inr(total)}`;

  const go = () =>
    startTransition(async () => {
      const result = await toast.action(() =>
        accepting ? acceptApplication({ applicationId: application!.id, ...w }) : sendOffers({ briefId: view.brief.id, offers: [{ creatorId: creator.id, ...w }] })
      );
      if (result?.ok) {
        onClose();
        router.refresh();
      }
    });
  const submit = () =>
    confirm(
      accepting
        ? { title: `Accept ${creator.name} at ${inr(total)}?`, message: `They are agreed straight away for ${workSum(w)}, and emailed. Their agreement is next.`, confirmLabel: 'Accept' }
        : { title: `Send ${creator.name} an offer of ${inr(total)}?`, message: `For ${workSum(w)}. They are emailed and have 48 hours to accept, decline${view.negotiable ? ' or suggest a different fee' : ''}.`, confirmLabel: 'Send offer' },
      go
    );

  const box = (label: string, value: string, set: (v: string) => void) => (
    <label>
      <span className={styles.label}>{label}</span>
      <input className={`${styles.input} ${styles.full}`} inputMode="numeric" value={value} onChange={(e) => set(e.target.value)} />
    </label>
  );

  return (
    <SidePanel
      open
      onClose={onClose}
      backLabel={`Back to ${view.brief.title}`}
      title={
        <>
          <div className={styles.briefTitle}>{creator.name}</div>
          <span className={styles.meta}>
            {view.brief.title} · {workText(each)} per creator
          </span>
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={isPending || Boolean(problem) || (full && !view.deals.some((d) => d.creator.id === creator.id && (d.state === 'offered' || d.state === 'countered')))}>
            {isPending ? 'Saving' : full ? 'No slots free' : problem ? 'Send offer' : label}
          </Button>
        </>
      }
    >
      {application && (
        <div className={styles.section}>
          <div className={styles.sectionTitle}>They applied at</div>
          <p className={styles.offerAmount}>{application.price !== null ? inr(application.price) : 'No price'}</p>
          <span className={styles.meta}>{application.reason ? `“${application.reason}”` : view.budget !== null && application.price === view.budget ? 'The budget' : ''}</span>
        </div>
      )}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>{application ? 'Their deal' : 'Offer'}</div>
        <div className={styles.offerLine}>
          {box('Videos', videos, setVideos)}
          {box('Fee per video (₹)', fee, setFee)}
          {box('Statics', statics, setStatics)}
          {box('Fee per static (₹)', staticFee, setStaticFee)}
          <span className={problem ? styles.meta : styles.money}>{problem ?? `${inr(total)} in all`}</span>
        </div>
        {application && application.price !== null && !problem && !accepting && (
          <p className={styles.meta}>This is not the {inr(application.price)} they asked for, so it goes to them as an offer.</p>
        )}
      </div>
      {confirmDialog}
    </SidePanel>
  );
}
