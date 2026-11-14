'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { sendInvoice } from '@/app/actions/offer';
import { toast } from '@/lib/toast';
import styles from './Offers.module.css';

/** The invoice number (their own series, suggested), a true-invoice tick, and Send. */
export default function SendInvoice({ campaignId, suggested, total }: { campaignId: string; suggested: string; total: string }) {
  const router = useRouter();
  const [number, setNumber] = useState(suggested);
  const [sure, setSure] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [confirm, dialog] = useConfirm();

  return (
    <div className={styles.suggest}>
      <label className={styles.field}>
        <span>Invoice number</span>
        <input value={number} onChange={(e) => setNumber(e.target.value)} autoComplete="off" />
      </label>
      <p className={styles.meta}>Your own series. Change it if you keep a different one.</p>
      <label className={styles.meta}>
        <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} /> This is a true invoice for work I did.
      </label>
      <div className={styles.actions}>
        <Button
          disabled={isPending || !sure || !number.trim()}
          onClick={() =>
            confirm({ title: `Send invoice ${number} for ${total}?`, message: 'BCN checks it and pays by bank transfer within 15 days. You get an email with the UTR.', confirmLabel: 'Send invoice' }, () =>
              startTransition(async () => {
                const r = await toast.action(() => sendInvoice({ campaignId, number }));
                if (r?.ok) router.refresh();
              })
            )
          }
        >
          {isPending ? 'Sending' : 'Send invoice to BCN'}
        </Button>
      </div>
      {dialog}
    </div>
  );
}
