'use client';

import { useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import SidePanel from '@/components/shared/SidePanel';
import { useConfirm } from '@/components/shared/useConfirm';
import { completeCampaign, makeCampaignLive, recordPayment, returnInvoice } from '@/app/actions/campaign';
import { toast } from '@/lib/toast';
import styles from './campaigns.module.css';

/** Mark completed: the database refuses while anything is left, and says what. */
export function CompleteButton({ campaignId, ready }: { campaignId: string; ready: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirm, dialog] = useConfirm();
  const run = () =>
    startTransition(async () => {
      const r = await toast.action(() => completeCampaign(campaignId));
      if (r?.ok) router.refresh();
    });
  return (
    <>
      <Button
        variant={ready ? 'primary' : 'secondary'}
        size="small"
        disabled={isPending}
        onClick={() =>
          ready
            ? confirm({ title: 'Mark this campaign completed?', message: 'Every video is approved and every creator is paid. The brand sees it as completed.', confirmLabel: 'Mark completed' }, run)
            : run()
        }
      >
        {isPending ? 'Checking' : 'Mark completed'}
      </Button>
      {dialog}
    </>
  );
}

export function MakeLiveButton({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <Button
      size="small"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          const r = await toast.action(() => makeCampaignLive(campaignId));
          if (r?.ok) router.refresh();
        })
      }
    >
      {isPending ? 'Saving' : 'Make it live'}
    </Button>
  );
}

/**
 * Check and pay one invoice: the invoice itself (rendered on the server and
 * passed in), the checks, then either the date and UTR of the bank transfer,
 * or send it back with a reason.
 */
export function PayPanel({
  invoiceId,
  label,
  title,
  checks,
  bankChangedRecently,
  children,
}: {
  invoiceId: string;
  label: string;
  title: string;
  checks: { ok: boolean; text: string }[];
  bankChangedRecently: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'pay' | 'return'>('pay');
  const [paidOn, setPaidOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [utr, setUtr] = useState('');
  const [reason, setReason] = useState('');
  const [isPending, startTransition] = useTransition();

  const submit = () =>
    startTransition(async () => {
      const r = mode === 'pay' ? await toast.action(() => recordPayment({ invoiceId, paidOn, reference: utr })) : await toast.action(() => returnInvoice({ invoiceId, reason }));
      if (r?.ok) {
        setOpen(false);
        router.refresh();
      }
    });

  return (
    <>
      <Button size="small" onClick={() => setOpen(true)}>
        {label}
      </Button>
      <SidePanel
        open={open}
        onClose={() => setOpen(false)}
        backLabel="Back to payments"
        title={<div className={styles.briefTitle}>{title}</div>}
        footer={
          <>
            <Button variant="secondary" onClick={() => setMode(mode === 'pay' ? 'return' : 'pay')}>
              {mode === 'pay' ? 'Send back instead' : 'Pay instead'}
            </Button>
            <Button onClick={submit} disabled={isPending || (mode === 'pay' ? utr.trim().length < 4 : reason.trim().length < 5)}>
              {isPending ? 'Saving' : mode === 'pay' ? 'Mark as paid' : 'Send back'}
            </Button>
          </>
        }
      >
        <div className={styles.section}>{children}</div>
        <div className={styles.section}>
          <div className={styles.sectionTitle}>Checked by the platform</div>
          <ul className={styles.gateList} style={{ display: 'grid' }}>
            {checks.map((c) => (
              <li key={c.text} className={c.ok ? `${styles.check} ${styles.checkOk}` : styles.check}>
                {c.text}
              </li>
            ))}
            {bankChangedRecently && <li className={styles.check}>Bank details changed in the last 30 days. Confirm with them by phone before paying.</li>}
          </ul>
        </div>
        {mode === 'pay' ? (
          <div className={styles.section}>
            <div className={styles.sectionTitle}>Paid by bank transfer</div>
            <div className={styles.fieldRow}>
              <label>
                <span className={styles.label}>Paid on</span>
                <input className={styles.input} style={{ width: '100%' }} type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
              </label>
              <label>
                <span className={styles.label}>UTR</span>
                <input className={styles.input} style={{ width: '100%' }} value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="e.g. 3341 0912 7781" />
              </label>
            </div>
            <p className={styles.hint}>The creator gets the UTR in their payment email. Payouts from here come later; this record already has room for them.</p>
          </div>
        ) : (
          <div className={styles.section}>
            <div className={styles.sectionTitle}>What to fix</div>
            <textarea className={styles.textarea} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The PAN on the invoice doesn’t match your profile." />
            <p className={styles.hint}>They see this, fix it and send the invoice again.</p>
          </div>
        )}
      </SidePanel>
    </>
  );
}
