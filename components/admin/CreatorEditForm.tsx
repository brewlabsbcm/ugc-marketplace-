'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import { OptionTileGroup, type Option } from '@/components/shared/OptionTile';
import { updateCreatorProfile } from '@/app/actions/admin-creator';
import { reviewCreator } from '@/app/actions/review';
import {
  adminCreatorEditSchema,
  SHOOT_CAPACITIES,
  type AdminCreatorEdit,
  type AdminCreatorEditInput,
} from '@/lib/schemas/creator';
import { AGE_GROUP_OPTIONS, EQUIPMENT_OPTIONS, GENDER_OPTIONS, RATE_BAND_OPTIONS, TURNAROUND_OPTIONS } from '@/lib/options';
import { LANGUAGES } from '@/lib/languages';
import { ROUTES } from '@/lib/routes';
import type { Category, ContentStyle, CreatorStatus } from '@/lib/types';
import styles from './admin.module.css';

const LANGUAGE_OPTIONS: Option[] = LANGUAGES.map((l) => ({
  value: l.value,
  label: l.label,
  script: l.value !== 'english',
  rtl: l.rtl,
}));

/**
 * Archive (approved -> rejected) and restore (rejected -> approved) used to
 * be a single click on the list — no confirmation — on ApprovedCreators.tsx
 * / ArchivedCreators.tsx respectively. Both status flips now live only
 * here, gated behind the same ConfirmDialog pattern creator-side account
 * deactivation already uses (components/creator/SettingsPanel.tsx), since
 * both are the same kind of consequential, hard-to-notice status change.
 */
function StatusActionSection({ creatorId, status }: { creatorId: string; status: CreatorStatus }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (status !== 'approved' && status !== 'rejected') return null;

  const target = status === 'approved' ? 'rejected' : 'approved';
  const destination = target === 'rejected' ? ROUTES.admin.archived : ROUTES.admin.approved;

  const change = () => {
    setError('');
    startTransition(async () => {
      const result = await reviewCreator(creatorId, target);
      if (!result.ok) {
        setConfirmOpen(false);
        setError(result.message);
      } else {
        router.push(destination);
      }
    });
  };

  return (
    <div className={styles.section} style={{ marginBottom: '1.6rem' }}>
      {status === 'approved' ? (
        <>
          <p className={styles.sectionTitle}>Archive</p>
          <p className={styles.groupHint} style={{ marginBottom: '0.8rem' }}>
            Moves this creator out of the approved roster. They can be restored from Archived later.
          </p>
        </>
      ) : (
        <>
          <p className={styles.sectionTitle}>Restore</p>
          <p className={styles.groupHint} style={{ marginBottom: '0.8rem' }}>
            Moves this creator back onto the approved roster.
          </p>
        </>
      )}

      {error && <p className={styles.queueError}>{error}</p>}

      <Button
        variant={status === 'approved' ? 'danger' : 'secondary'}
        size="small"
        disabled={isPending}
        onClick={() => setConfirmOpen(true)}
      >
        {status === 'approved' ? 'Move to archive' : 'Move to approved'}
      </Button>

      <ConfirmDialog
        open={confirmOpen}
        title={status === 'approved' ? 'Archive this creator?' : 'Restore this creator?'}
        message={
          status === 'approved'
            ? "They'll lose access to briefs and drop off the approved roster immediately. You can move them back from the Archived tab later."
            : "They'll regain full access to briefs and reappear on the approved roster immediately."
        }
        confirmLabel={status === 'approved' ? 'Archive' : 'Restore'}
        danger={status === 'approved'}
        isPending={isPending}
        onConfirm={change}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

export default function CreatorEditForm({
  creatorId,
  status,
  defaultValues,
  categories,
  contentStyles,
}: {
  creatorId: string;
  status: CreatorStatus;
  defaultValues: AdminCreatorEditInput;
  categories: Category[];
  contentStyles: ContentStyle[];
}) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    control,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<AdminCreatorEditInput, unknown, AdminCreatorEdit>({
    resolver: zodResolver(adminCreatorEditSchema),
    mode: 'onTouched',
    defaultValues,
  });

  const availability = watch('availability');

  const onSubmit = (values: AdminCreatorEdit) => {
    setMessage(null);
    startTransition(async () => {
      const result = await updateCreatorProfile(creatorId, values);
      setMessage({ ok: result.ok, text: result.message });
      if (result.ok) router.refresh();
    });
  };

  const categoryOptions: Option[] = categories.map((c) => ({ value: c.id, label: c.label }));
  const styleOptions: Option[] = contentStyles.map((s) => ({ value: s.slug, label: s.label }));

  return (
    <>
      <StatusActionSection creatorId={creatorId} status={status} />

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
      {message && (
        <p className={message.ok ? styles.authNoteOk : styles.queueError}>{message.text}</p>
      )}

      <div className={styles.expandBody} style={{ marginBottom: '1.4rem' }}>
        <FormField label="Full name" error={errors.fullName?.message} {...register('fullName')} />
        <FormField label="City" error={errors.city?.message} {...register('city')} />
        <FormField label="Phone / WhatsApp" type="tel" error={errors.phone?.message} {...register('phone')} />
        <FormField label="Email" type="email" error={errors.email?.message} {...register('email')} />
        <FormField label="Referred by" error={errors.referredBy?.message} {...register('referredBy')} />
      </div>

      <fieldset className={styles.group}>
        <legend className={styles.groupLabel}>Gender</legend>
        <Controller
          control={control}
          name="gender"
          render={({ field }) => (
            <OptionTileGroup
              label="Gender"
              options={GENDER_OPTIONS.map((o) => ({ ...o }))}
              value={field.value ?? ''}
              multiple={false}
              onChange={field.onChange}
            />
          )}
        />
        {errors.gender && <p className={styles.queueError}>{errors.gender.message}</p>}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupLabel}>Age group</legend>
        <Controller
          control={control}
          name="ageGroup"
          render={({ field }) => (
            <OptionTileGroup
              label="Age group"
              options={AGE_GROUP_OPTIONS.map((o) => ({ ...o }))}
              value={field.value ?? ''}
              multiple={false}
              onChange={field.onChange}
            />
          )}
        />
        {errors.ageGroup && <p className={styles.queueError}>{errors.ageGroup.message}</p>}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupLabel}>Categories</legend>
        <Controller
          control={control}
          name="categoryIds"
          render={({ field }) => (
            <OptionTileGroup
              label="Categories"
              options={categoryOptions}
              value={field.value}
              multiple
              onChange={field.onChange}
            />
          )}
        />
        {errors.categoryIds && <p className={styles.queueError}>{errors.categoryIds.message}</p>}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupLabel}>Content styles</legend>
        <Controller
          control={control}
          name="contentStyles"
          render={({ field }) => (
            <OptionTileGroup
              label="Content styles"
              options={styleOptions}
              value={field.value}
              multiple
              onChange={field.onChange}
            />
          )}
        />
        {errors.contentStyles && <p className={styles.queueError}>{errors.contentStyles.message}</p>}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupLabel}>Languages</legend>
        <Controller
          control={control}
          name="languages"
          render={({ field }) => (
            <OptionTileGroup
              label="Languages"
              options={LANGUAGE_OPTIONS}
              value={field.value}
              multiple
              onChange={field.onChange}
            />
          )}
        />
        {errors.languages && <p className={styles.queueError}>{errors.languages.message}</p>}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupLabel}>Equipment available</legend>
        <Controller
          control={control}
          name="equipment"
          render={({ field }) => (
            <OptionTileGroup
              label="Equipment available"
              options={EQUIPMENT_OPTIONS.map((o) => ({ ...o }))}
              value={field.value}
              multiple
              onChange={field.onChange}
            />
          )}
        />
        {errors.equipment && <p className={styles.queueError}>{errors.equipment.message}</p>}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupLabel}>Turnaround</legend>
        <Controller
          control={control}
          name="turnaround"
          render={({ field }) => (
            <OptionTileGroup
              label="Turnaround"
              options={TURNAROUND_OPTIONS.map((o) => ({ ...o }))}
              value={field.value ?? ''}
              multiple={false}
              onChange={field.onChange}
            />
          )}
        />
        {errors.turnaround && <p className={styles.queueError}>{errors.turnaround.message}</p>}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupLabel}>Rate band</legend>
        <Controller
          control={control}
          name="rateBand"
          render={({ field }) => (
            <OptionTileGroup
              label="Rate band"
              options={RATE_BAND_OPTIONS.map((o) => ({ ...o }))}
              value={field.value ?? ''}
              multiple={false}
              onChange={field.onChange}
            />
          )}
        />
        {errors.rateBand && <p className={styles.queueError}>{errors.rateBand.message}</p>}
      </fieldset>

      <label className={styles.filterLabel} htmlFor="admin-bio">
        Bio
      </label>
      <textarea id="admin-bio" className={styles.textarea} rows={3} {...register('bio')} />

      <label className={styles.filterLabel} htmlFor="admin-availability" style={{ marginTop: '1rem', display: 'block' }}>
        Availability
      </label>
      <select id="admin-availability" className={styles.filterSelect} {...register('availability')}>
        <option value="Available">Available</option>
        <option value="Not available">Not available</option>
      </select>

      {availability !== 'Not available' && (
        <>
          <label
            className={styles.filterLabel}
            htmlFor="admin-shoot-capacity"
            style={{ marginTop: '1rem', display: 'block' }}
          >
            Shoot capacity
          </label>
          <select id="admin-shoot-capacity" className={styles.filterSelect} {...register('shootCapacity')}>
            <option value="">Not specified</option>
            {SHOOT_CAPACITIES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </>
      )}

      <div className={styles.actions} style={{ marginTop: '1.6rem' }}>
        <Button type="submit" variant="primary" disabled={isPending}>
          {isPending ? 'Saving' : 'Save changes'}
        </Button>
        <Button variant="ghost" href={ROUTES.admin.creators}>
          Back
        </Button>
      </div>
      </form>
    </>
  );
}
