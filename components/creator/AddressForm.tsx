'use client';

import { useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { upsertShippingAddress } from '@/app/actions/address';
import { shippingAddressSchema, type ShippingAddressInput } from '@/lib/schemas/address';
import { toast } from '@/lib/toast';
import { useUnsavedChanges } from '@/lib/useUnsavedChanges';
import type { ShippingAddress } from '@/lib/types';
import styles from './creator.module.css';

export default function AddressForm({ existing }: { existing: ShippingAddress | null }) {
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ShippingAddressInput>({
    resolver: zodResolver(shippingAddressSchema),
    mode: 'onTouched',
    defaultValues: existing
      ? {
          recipientName: existing.recipient_name,
          phone: existing.phone,
          addressLine1: existing.address_line1,
          addressLine2: existing.address_line2 ?? '',
          city: existing.city,
          state: existing.state ?? '',
          pincode: existing.pincode ?? '',
        }
      : undefined,
  });
  useUnsavedChanges(isDirty);

  const onSubmit = (values: ShippingAddressInput) => {
    startTransition(async () => {
      const result = await toast.action(() => upsertShippingAddress(values));
      if (result?.ok) reset(values);
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className={styles.formStack} noValidate>
      <p className={styles.formIntro}>Where products for your campaigns are sent. Only BCN sees it.</p>
      <div className={styles.formRow}>
        <FormField label="Recipient name" autoComplete="name" error={errors.recipientName?.message} {...register('recipientName')} />
        <FormField label="Phone" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
      </div>
      <FormField label="Address line 1" autoComplete="address-line1" error={errors.addressLine1?.message} {...register('addressLine1')} />
      <FormField
        label="Address line 2 (optional)"
        autoComplete="address-line2"
        error={errors.addressLine2?.message}
        {...register('addressLine2')}
      />
      <div className={styles.formRow}>
        <FormField label="City" autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
        <FormField label="State" autoComplete="address-level1" error={errors.state?.message} {...register('state')} />
      </div>
      <div className={styles.formNarrow}>
        <FormField label="PIN code" inputMode="numeric" autoComplete="postal-code" error={errors.pincode?.message} {...register('pincode')} />
      </div>
      <div className={styles.formActions}>
        <Button type="submit" variant="primary" disabled={isPending}>
          {isPending ? 'Saving' : existing ? 'Update address' : 'Save address'}
        </Button>
      </div>
    </form>
  );
}
