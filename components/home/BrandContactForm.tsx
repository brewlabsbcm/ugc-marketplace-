'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { submitBrandInquiry } from '@/app/actions/brand-inquiry';
import { brandInquirySchema, HELP_TYPES, BUSINESS_STATUSES, type BrandInquiryInput } from '@/lib/schemas/brand-inquiry';
import fieldStyles from '@/components/shared/FormField.module.css';
import styles from './BrandContactForm.module.css';

export default function BrandContactForm() {
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BrandInquiryInput>({ resolver: zodResolver(brandInquirySchema), mode: 'onTouched' });

  const onSubmit = (values: BrandInquiryInput) => {
    setResult(null);
    startTransition(async () => {
      const res = await submitBrandInquiry(values);
      setResult({ ok: res.ok, text: res.message });
      if (res.ok) reset();
    });
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormField label="Name" error={errors.name?.message} {...register('name')} />
      <FormField label="Work Email" type="email" error={errors.workEmail?.message} {...register('workEmail')} />
      <FormField label="Company Name" error={errors.companyName?.message} {...register('companyName')} />

      <label className={fieldStyles.field}>
        <span className={fieldStyles.label}>How can we help you?</span>
        <select className={styles.select} {...register('helpType')} defaultValue="">
          <option value="" disabled>
            Select one
          </option>
          {HELP_TYPES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        {errors.helpType && <span className={fieldStyles.error}>{errors.helpType.message}</span>}
      </label>

      <FormField label="Phone Number" type="tel" error={errors.phone?.message} {...register('phone')} />

      <label className={fieldStyles.field}>
        <span className={fieldStyles.label}>Business Status</span>
        <select className={styles.select} {...register('businessStatus')} defaultValue="">
          <option value="" disabled>
            Select one
          </option>
          {BUSINESS_STATUSES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        {errors.businessStatus && <span className={fieldStyles.error}>{errors.businessStatus.message}</span>}
      </label>

      <label className={styles.field}>
        <span className={styles.label}>Anything you&rsquo;d like us to know?</span>
        <textarea className={styles.textarea} rows={5} {...register('message')} />
        {errors.message && <span className={styles.error}>{errors.message.message}</span>}
      </label>

      {result && (
        <p className={result.ok ? styles.resultOk : styles.resultError} role="status">
          {result.text}
        </p>
      )}

      <Button type="submit" variant="primary" disabled={isPending} block>
        {isPending ? 'Sending…' : 'Send message'}
      </Button>
    </form>
  );
}
