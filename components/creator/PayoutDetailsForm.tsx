'use client';

import { useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { upsertPayoutDetails } from '@/app/actions/payout';
import { payoutDetailsSchema, type PayoutDetailsInput } from '@/lib/schemas/payout';
import { toast } from '@/lib/toast';
import { useUnsavedChanges } from '@/lib/useUnsavedChanges';
import type { PayoutDetails } from '@/lib/types';
import styles from './creator.module.css';

/** Saved numbers come back masked to their last four digits, so editing
 *  means typing the full number again. */
export default function PayoutDetailsForm({ existing }: { existing: PayoutDetails | null }) {
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<PayoutDetailsInput>({
    resolver: zodResolver(payoutDetailsSchema),
    mode: 'onTouched',
    defaultValues: existing
      ? {
          accountHolderName: existing.account_holder_name ?? '',
          bankName: existing.bank_name ?? '',
          accountNumber: existing.account_number ?? '',
          ifsc: existing.ifsc ?? '',
          panNumber: existing.pan_number ?? '',
        }
      : undefined,
  });
  useUnsavedChanges(isDirty);

  const onSubmit = (values: PayoutDetailsInput) => {
    startTransition(async () => {
      const result = await toast.action(() => upsertPayoutDetails(values));
      if (result?.ok) reset(values);
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className={styles.formStack} noValidate>
      <p className={styles.formIntro}>
        BCN pays you directly, so we need these before your first payment. They are stored encrypted and shown back with
        only the last four digits.
      </p>
      <FormField label="Account holder name" autoComplete="name" error={errors.accountHolderName?.message} {...register('accountHolderName')} />
      <div className={styles.formRow}>
        <FormField label="Bank name" error={errors.bankName?.message} {...register('bankName')} />
        <FormField label="Account number" inputMode="numeric" autoComplete="off" error={errors.accountNumber?.message} {...register('accountNumber')} />
      </div>
      <div className={styles.formRow}>
        <FormField label="IFSC code" autoComplete="off" error={errors.ifsc?.message} {...register('ifsc')} />
        <FormField label="PAN number" autoComplete="off" error={errors.panNumber?.message} {...register('panNumber')} />
      </div>
      <div className={styles.formActions}>
        <Button type="submit" variant="primary" disabled={isPending}>
          {isPending ? 'Saving' : existing ? 'Update bank details' : 'Save bank details'}
        </Button>
      </div>
    </form>
  );
}
