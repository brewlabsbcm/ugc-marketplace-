'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { upsertShippingAddress } from '@/app/actions/address';
import { shippingAddressSchema, type ShippingAddressInput } from '@/lib/schemas/address';
import type { ShippingAddress } from '@/lib/types';
import fieldStyles from '@/components/shared/FormField.module.css';
import styles from './creator.module.css';

export default function AddressForm({ existing }: { existing: ShippingAddress | null }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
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

  const onSubmit = (values: ShippingAddressInput) => {
    setMessage(null);
    startTransition(async () => {
      const result = await upsertShippingAddress(values);
      setMessage({ ok: result.ok, text: result.message });
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className={fieldStyles.duo}>
        <FormField label="Recipient name" error={errors.recipientName?.message} {...register('recipientName')} />
        <FormField label="Phone" error={errors.phone?.message} {...register('phone')} />
      </div>

      <div style={{ marginTop: '1rem' }}>
        <FormField label="Address line 1" error={errors.addressLine1?.message} {...register('addressLine1')} />
      </div>

      <div style={{ marginTop: '1rem' }}>
        <FormField
          label="Address line 2 (optional)"
          error={errors.addressLine2?.message}
          {...register('addressLine2')}
        />
      </div>

      <div className={fieldStyles.duo} style={{ marginTop: '1rem' }}>
        <FormField label="City" error={errors.city?.message} {...register('city')} />
        <FormField label="State" error={errors.state?.message} {...register('state')} />
      </div>

      <div style={{ marginTop: '1rem', maxWidth: '200px' }}>
        <FormField label="PIN code" error={errors.pincode?.message} {...register('pincode')} />
      </div>

      {message && (
        <p className={message.ok ? styles.authNoteOk : styles.authNoteError} style={{ marginTop: '1rem' }}>
          {message.text}
        </p>
      )}

      <Button type="submit" variant="primary" disabled={isPending} arrow>
        {isPending ? 'Saving' : existing ? 'Update address' : 'Save address'}
      </Button>
    </form>
  );
}
