'use client';

import { useState, useTransition } from 'react';
import FormField from '@/components/shared/FormField';
import OptionTile from '@/components/shared/OptionTile';
import Button from '@/components/shared/Button';
import { saveInvoiceDetails } from '@/app/actions/payout';
import { toast } from '@/lib/toast';
import type { PayoutDetails } from '@/lib/types';
import styles from './creator.module.css';

/**
 * Details for invoices: legal name as on PAN, GST, billing address. The
 * platform prints these on every invoice it makes for the creator. Needs
 * the bank account saved first (same record).
 */
export default function InvoiceDetailsForm({ existing }: { existing: PayoutDetails | null }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [v, setV] = useState({
    legalName: existing?.legal_name ?? '',
    gstRegistered: existing?.gst_registered ?? false,
    gstin: existing?.gstin ?? '',
    line1: existing?.billing_address_line1 ?? '',
    line2: existing?.billing_address_line2 ?? '',
    city: existing?.billing_city ?? '',
    state: existing?.billing_state ?? '',
    pincode: existing?.billing_pincode ?? '',
  });
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((cur) => ({ ...cur, [k]: e.target.value }));

  if (!existing) {
    return <p className={styles.formIntro}>Save your bank account above first. Then add the details that go on your invoices.</p>;
  }

  return (
    <form
      className={styles.formStack}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setError('');
        startTransition(async () => {
          const r = await toast.action(() => saveInvoiceDetails(v));
          if (r && !r.ok) setError(r.message ?? '');
        });
      }}
    >
      <p className={styles.formIntro}>Printed on every invoice BCN’s platform makes for you. They must match your PAN card.</p>
      <FormField label="Legal name, as on your PAN card" value={v.legalName} onChange={set('legalName')} autoComplete="name" />
      <div>
        <p className={styles.formIntro}>Are you registered for GST?</p>
        <div className={styles.formRow}>
          {[
            { value: 'no', label: 'No' },
            { value: 'yes', label: 'Yes, I have a GSTIN' },
          ].map((o) => (
            <OptionTile key={o.value} option={o} multiple={false} selected={(o.value === 'yes') === v.gstRegistered} onToggle={(val) => setV((cur) => ({ ...cur, gstRegistered: val === 'yes' }))} />
          ))}
        </div>
      </div>
      {v.gstRegistered && <FormField label="GSTIN" value={v.gstin} onChange={set('gstin')} autoComplete="off" />}
      <FormField label="Billing address" value={v.line1} onChange={set('line1')} autoComplete="address-line1" />
      <FormField label="Address line 2 (optional)" value={v.line2} onChange={set('line2')} autoComplete="address-line2" />
      <div className={styles.formRow}>
        <FormField label="City" value={v.city} onChange={set('city')} autoComplete="address-level2" />
        <FormField label="State" value={v.state} onChange={set('state')} autoComplete="address-level1" />
      </div>
      <FormField label="PIN code" inputMode="numeric" value={v.pincode} onChange={set('pincode')} autoComplete="postal-code" />
      {error && (
        <p role="alert" className={styles.formIntro}>
          {error}
        </p>
      )}
      <div className={styles.formActions}>
        <Button type="submit" disabled={isPending}>
          {isPending ? 'Saving' : 'Save invoice details'}
        </Button>
      </div>
    </form>
  );
}
