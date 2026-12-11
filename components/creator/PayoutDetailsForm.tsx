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
import type { MaskedPayout } from '@/lib/data/payout';
import styles from './creator.module.css';

/** Saved numbers come back masked to their last four digits, so editing
 *  means typing the full number again. */
export default function PayoutDetailsForm({ existing }: { existing: MaskedPayout | null }) {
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
          accountNumber: '',
          ifsc: existing.ifsc ?? '',
          panNumber: '',
        }
      : undefined,
  });
  useUnsavedChanges(isDirty);

  const onSubmit = (values: PayoutDetailsInput) => {
    startTransition(async () => {
      const result = await toast.action(() => upsertPayoutDetails(values));
      // The numbers are not kept on screen once saved.
      if (result?.ok) reset({ ...values, accountNumber: '', panNumber: '' });
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className={styles.formStack} noValidate>
      <p className={styles.formIntro}>
        BCN pays you directly, so we need these before your first payment. They are stored encrypted and shown back with
        only the last four digits.{existing && ' To change anything here, type the account number and PAN in full again.'}
      </p>
      <FormField label="Account holder name" autoComplete="name" error={errors.accountHolderName?.message} {...register('accountHolderName')} />
      <div className={styles.formRow}>
        <FormField label="Bank name" error={errors.bankName?.message} {...register('bankName')} />
        <FormField label="Account number" inputMode="numeric" autoComplete="off" placeholder={existing?.account_last4 ? `Saved, ending ${existing.account_last4}` : undefined} error={errors.accountNumber?.message} {...register('accountNumber')} />
      </div>
      <div className={styles.formRow}>
        <FormField label="IFSC code" autoComplete="off" error={errors.ifsc?.message} {...register('ifsc')} />
        <FormField label="PAN number" autoComplete="off" placeholder={existing?.pan_last4 ? `Saved, ending ${existing.pan_last4}` : undefined} error={errors.panNumber?.message} {...register('panNumber')} />
      </div>
      <div className={styles.formActions}>
        <Button type="submit" variant="primary" disabled={isPending}>
          {isPending ? 'Saving' : existing ? 'Update bank details' : 'Save bank details'}
        </Button>
      </div>
    </form>
  );
}
