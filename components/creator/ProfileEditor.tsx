'use client';

import { useTransition } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import MultiSelect from '@/components/shared/MultiSelect';
import SaveBar from '@/components/shared/SaveBar';
import type { Option } from '@/components/shared/OptionTile';
import SocialProfilesField from './SocialProfilesField';
import SampleLinksField from './SampleLinksField';
import { saveProfile } from '@/app/actions/profile';
import { creatorProfileSchema, type CreatorProfile, type CreatorProfileInput } from '@/lib/schemas/creator';
import { toast } from '@/lib/toast';
import { useUnsavedChanges } from '@/lib/useUnsavedChanges';
import { rowErrors } from '@/lib/rowErrors';
import styles from './creator.module.css';

const FORM_ID = 'creator-profile';

/**
 * What BCN sees when matching a creator to work. Lists come from the
 * database (Admin, Settings, Lists), not from code. The save bar appears
 * once something changes; a failed save keeps everything typed.
 */
export default function ProfileEditor({
  profile,
  categoryOptions,
  styleOptions,
  languageOptions,
}: {
  profile: CreatorProfileInput;
  categoryOptions: Option[];
  styleOptions: Option[];
  languageOptions: Option[];
}) {
  const [isPending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<CreatorProfileInput, unknown, CreatorProfile>({
    resolver: zodResolver(creatorProfileSchema),
    mode: 'onTouched',
    defaultValues: profile,
  });
  useUnsavedChanges(isDirty);

  const onSubmit = (values: CreatorProfile) => {
    startTransition(async () => {
      const result = await toast.action(() => saveProfile(values));
      if (result?.ok) reset(values);
    });
  };

  const socialErrors = rowErrors<{ handle?: { message?: string } }>(errors.socialProfiles, (e) => e.handle?.message);
  const sampleErrors = rowErrors<{ message?: string }>(errors.sampleLinks, (e) => e.message);

  return (
    <form
      id={FORM_ID}
      onSubmit={handleSubmit(onSubmit, () => toast.error('Some fields need a look', 'They’re marked in red below.'))}
      className={styles.formStack}
      noValidate
    >
      <label className={styles.textareaField}>
        <span className={styles.textareaLabel}>Bio</span>
        <textarea
          rows={3}
          className={styles.textarea}
          placeholder="Two or three lines about you and the content you make."
          {...register('bio')}
        />
        {errors.bio && <span className={styles.fieldError}>{errors.bio.message}</span>}
      </label>

      <Controller
        control={control}
        name="categoryIds"
        render={({ field }) => (
          <MultiSelect
            label="Categories"
            placeholder="Choose your categories"
            hint="The first one you pick is your main category."
            options={categoryOptions}
            value={field.value}
            onChange={field.onChange}
            error={errors.categoryIds?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="contentStyles"
        render={({ field }) => (
          <MultiSelect
            label="Content styles you shoot"
            placeholder="Choose styles"
            options={styleOptions}
            value={field.value}
            onChange={field.onChange}
            error={errors.contentStyles?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="languages"
        render={({ field }) => (
          <MultiSelect
            label="Languages you shoot in"
            placeholder="Choose languages"
            options={languageOptions}
            value={field.value}
            onChange={field.onChange}
            allowOther="Add language"
            error={errors.languages?.message}
          />
        )}
      />

      <fieldset className={styles.group}>
        <legend className={styles.groupLabel}>Where people can find you</legend>
        <Controller
          control={control}
          name="socialProfiles"
          render={({ field }) => <SocialProfilesField value={field.value} onChange={field.onChange} errors={socialErrors} />}
        />
        {typeof errors.socialProfiles?.message === 'string' && <p className={styles.fieldError}>{errors.socialProfiles.message}</p>}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupLabel}>Sample links</legend>
        <p className={styles.groupHint}>Optional, up to three.</p>
        <Controller
          control={control}
          name="sampleLinks"
          render={({ field }) => <SampleLinksField value={field.value ?? []} onChange={field.onChange} errors={sampleErrors} />}
        />
      </fieldset>

      <SaveBar dirty={isDirty} pending={isPending} onReset={() => reset()} form={FORM_ID} />
    </form>
  );
}
