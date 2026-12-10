'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import SidePanel from '@/components/shared/SidePanel';
import { dropCreator, recordSettlement } from '@/app/actions/campaign';
import { toast } from '@/lib/toast';
import { todayIST } from '@/lib/dates';
import { parseRupees } from '@/lib/schemas/campaign';
import styles from './campaigns.module.css';

/** Takes a creator who agreed off the campaign, with what is owed. Owners only (the action checks). */
export function DropCreator({ campaignId, creatorId, name, total, contentFee = 0, productSent = false }: { campaignId: string; creatorId: string; name: string; total: string; contentFee?: number; productSent?: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('0');
  const [reason, setReason] = useState('');
  const [back, setBack] = useState(productSent);
  const ready = parseRupees(amount) !== null && reason.trim().length >= 5;
  const save = () =>
    startTransition(async () => {
      const r = await toast.action(() => dropCreator({ campaignId, creatorId, amount, reason, productToReturn: productSent && back }));
      if (r?.ok) {
        setOpen(false);
        router.refresh();
      }
    });
  return (
    <>
      <Button size="small" variant="ghost" onClick={() => setOpen(true)}>
        Drop
      </Button>
      <SidePanel
        open={open}
        onClose={() => setOpen(false)}
        backLabel="Back to campaign"
        title={
          <>
            <div className={styles.briefTitle}>Drop {name}</div>
            <span className={styles.meta}>Agreed at {total}. They come off every brief in this campaign and their slots open up. They are emailed. This can’t be undone.</span>
          </>
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={save} disabled={isPending || !ready}>
              {isPending ? 'Saving' : 'Drop creator'}
            </Button>
          </>
        }
      >
        <label>
          <span className={styles.label}>Amount owed (₹)</span>
          <input className={`${styles.input} ${styles.full}`} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
          {parseRupees(amount) === null && <span className={styles.meta}>Use a number. Zero is fine.</span>}
        </label>
        {contentFee > 0 && (
          <span className={styles.briefActions}>
            {[0, 0.25, 0.5].map((share) => (
              <Button key={share} size="small" variant="ghost" onClick={() => setAmount(String(Math.round(contentFee * share)))}>
                {share === 0 ? 'Nothing' : `Part payment ₹${Math.round(contentFee * share).toLocaleString('en-IN')}`}
              </Button>
            ))}
          </span>
        )}
        {productSent && (
          <label className={styles.inlineCheck}>
            <input type="checkbox" checked={back} onChange={(e) => setBack(e.target.checked)} /> They have to send the product back
          </label>
        )}
        <label>
          <span className={styles.label}>Reason (only BCN sees this)</span>
          <textarea className={styles.textarea} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
        </label>
      </SidePanel>
    </>
  );
}

/** What a dropped creator is owed, paid by bank transfer. */
export function SettlementPanel({ campaignId, creatorId, name, amount }: { campaignId: string; creatorId: string; name: string; amount: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [paidOn, setPaidOn] = useState(() => todayIST());
  const [utr, setUtr] = useState('');
  const save = () =>
    startTransition(async () => {
      const r = await toast.action(() => recordSettlement({ campaignId, creatorId, paidOn, reference: utr }));
      if (r?.ok) {
        setOpen(false);
        router.refresh();
      }
    });
  return (
    <>
      <Button size="small" onClick={() => setOpen(true)}>
        Record payment
      </Button>
      <SidePanel
        open={open}
        onClose={() => setOpen(false)}
        backLabel="Back to payments"
        title={
          <div className={styles.briefTitle}>
            {amount} to {name}
          </div>
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={isPending || utr.trim().length < 4 || !paidOn || paidOn > todayIST()}>
              {isPending ? 'Saving' : 'Mark as paid'}
            </Button>
          </>
        }
      >
        <div className={styles.fieldRow}>
          <label>
            <span className={styles.label}>Paid on</span>
            <input className={`${styles.input} ${styles.full}`} type="date" max={todayIST()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
          </label>
          <label>
            <span className={styles.label}>UTR</span>
            <input className={`${styles.input} ${styles.full}`} value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="e.g. 3341 0912 7781" />
          </label>
        </div>
      </SidePanel>
    </>
  );
}
