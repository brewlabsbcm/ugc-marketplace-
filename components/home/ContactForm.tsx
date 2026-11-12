'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import FormField from '@/components/shared/FormField';
import { OptionTileGroup } from '@/components/shared/OptionTile';
import { submitBrandInquiry } from '@/app/actions/brand-inquiry';
import { brandInquirySchema, BUDGETS, SERVICES, type BrandInquiryInput } from '@/lib/schemas/brand-inquiry';
import { cx } from '@/lib/utils';
import fieldStyles from '@/components/shared/FormField.module.css';
import landing from './landing.module.css';
import styles from './ContactForm.module.css';

const DEFAULTS: BrandInquiryInput = {
  name: '',
  brandName: '',
  email: '',
  website: '',
  phone: '',
  services: [],
  budget: undefined,
  message: '',
  nickname: '',
};

const toOptions = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

export default function ContactForm() {
  const [sent, setSent] = useState<{ name: string; email: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const sentRef = useRef<HTMLHeadingElement>(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BrandInquiryInput>({
    resolver: zodResolver(brandInquirySchema),
    mode: 'onTouched',
    defaultValues: DEFAULTS,
  });

  useEffect(() => {
    if (sent) sentRef.current?.focus();
  }, [sent]);

  const onSubmit = (values: BrandInquiryInput) => {
    setError(null);
    startTransition(async () => {
      const res = await submitBrandInquiry(values);
      if (res.ok) {
        setSent({ name: values.name, email: values.email });
        reset(DEFAULTS);
      } else {
        setError(res.message);
      }
    });
  };

  if (sent) {
    return (
      <div className={styles.sent} role="status">
        <h3 ref={sentRef} tabIndex={-1} className={styles.sentTitle}>
          Message received.
        </h3>
        <p className={styles.sentText}>
          Thanks, {sent.name}. We&rsquo;ve received your message and will get in touch shortly at {sent.email}.
        </p>
        <button type="button" className={cx(landing.button, landing.secondary)} onClick={() => setSent(null)}>
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className={fieldStyles.duo}>
        <FormField label="Your name" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <FormField
          label="Brand name"
          autoComplete="organization"
          error={errors.brandName?.message}
          {...register('brandName')}
        />
      </div>

      <div className={fieldStyles.duo}>
        <FormField
          label="Brand email"
          type="email"
          autoComplete="email"
          placeholder="you@brand.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <FormField
          label="Website"
          inputMode="url"
          autoComplete="url"
          placeholder="brand.com"
          error={errors.website?.message}
          {...register('website')}
        />
      </div>

      <div className={fieldStyles.duo}>
        <FormField
          label="Phone (optional)"
          type="tel"
          autoComplete="tel"
          placeholder="+91"
          error={errors.phone?.message}
          {...register('phone')}
        />
      </div>

      <fieldset className={styles.group}>
        <legend className={fieldStyles.label}>What do you need help with?</legend>
        <Controller
          control={control}
          name="services"
          render={({ field }) => (
            <OptionTileGroup
              label="What do you need help with?"
              options={toOptions(SERVICES)}
              value={field.value}
              multiple
              onChange={(next) => {
                field.onChange(next);
                field.onBlur();
              }}
            />
          )}
        />
        {errors.services && <span className={fieldStyles.error}>{errors.services.message}</span>}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={fieldStyles.label}>Monthly budget (optional)</legend>
        <Controller
          control={control}
          name="budget"
          render={({ field }) => (
            <OptionTileGroup
              label="Monthly budget"
              options={toOptions(BUDGETS)}
              value={field.value ?? ''}
              multiple={false}
              onChange={field.onChange}
            />
          )}
        />
      </fieldset>

      <label className={fieldStyles.field}>
        <span className={fieldStyles.label}>Anything else we should know? (optional)</span>
        <textarea
          className={styles.textarea}
          rows={4}
          placeholder="The product, launch dates, platforms, creators or ads you like."
          aria-invalid={errors.message ? true : undefined}
          {...register('message')}
        />
        {errors.message && <span className={fieldStyles.error}>{errors.message.message}</span>}
      </label>

      {/* Honeypot: off screen and out of the tab order, so only bots fill it. */}
      <div className={styles.trap} aria-hidden="true">
        <label>
          Leave this empty
          <input type="text" tabIndex={-1} autoComplete="off" {...register('nickname')} />
        </label>
      </div>

      <div className={styles.submitRow}>
        <button type="submit" className={cx(landing.button, landing.primary, styles.submit)} disabled={isPending}>
          {isPending ? 'Sending enquiry' : 'Send enquiry'}
        </button>
        <p className={styles.fineprint}>We use these details only to reply to you.</p>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
