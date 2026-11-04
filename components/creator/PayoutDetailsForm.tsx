'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { upsertPayoutDetails } from '@/app/actions/payout';
import { payoutDetailsSchema, type PayoutDetailsInput } from '@/lib/schemas/payout';
import type { PayoutDetails } from '@/lib/types';
import fieldStyles from '@/components/shared/FormField.module.css';
import styles from './creator.module.css';

export default function PayoutDetailsForm({ existing }: { existing: PayoutDetails | null }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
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

  const onSubmit = (values: PayoutDetailsInput) => {
    setMessage(null);
    startTransition(async () => {
      const result = await upsertPayoutDetails(values);
      setMessage({ ok: result.ok, text: result.message });
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormField label="Account holder name" error={errors.accountHolderName?.message} {...register('accountHolderName')} />

      <div className={fieldStyles.duo} style={{ marginTop: '1rem' }}>
        <FormField label="Bank name" error={errors.bankName?.message} {...register('bankName')} />
        <FormField label="Account number" error={errors.accountNumber?.message} {...register('accountNumber')} />
      </div>

      <div className={fieldStyles.duo} style={{ marginTop: '1rem' }}>
        <FormField label="IFSC code" error={errors.ifsc?.message} {...register('ifsc')} />
        <FormField label="PAN number" error={errors.panNumber?.message} {...register('panNumber')} />
      </div>

      {message && (
        <p className={message.ok ? styles.authNoteOk : styles.authNoteError} style={{ marginTop: '1rem' }}>
          {message.text}
        </p>
      )}

      <Button type="submit" variant="primary" disabled={isPending} arrow>
        {isPending ? 'Saving' : existing ? 'Update bank details' : 'Save bank details'}
      </Button>
    </form>
  );
}
