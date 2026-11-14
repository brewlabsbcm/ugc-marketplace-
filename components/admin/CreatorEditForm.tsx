'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import type { Option } from '@/components/shared/OptionTile';
import MultiSelect from '@/components/shared/MultiSelect';
import SelectField from '@/components/shared/SelectField';
import { updateCreatorProfile } from '@/app/actions/admin-creator';
import { reviewCreator } from '@/app/actions/review';
import {
  adminCreatorEditSchema,
  type AdminCreatorEdit,
  type AdminCreatorEditInput,
} from '@/lib/schemas/creator';
import { AGE_GROUP_OPTIONS, GENDER_OPTIONS, RATE_BAND_OPTIONS, TURNAROUND_OPTIONS } from '@/lib/options';
import { ROUTES } from '@/lib/routes';
import type { Category, ContentStyle, CreatorStatus } from '@/lib/types';
import styles from './admin.module.css';
import { toast } from '@/lib/toast';

/**
 * Archive (approved -> rejected) and restore (rejected -> approved) used to
 * be a single click on the list — no confirmation — on the now-deleted
 * ApprovedCreators.tsx/ArchivedCreators.tsx pages. Both status flips now
 * live only here, gated behind the same ConfirmDialog pattern creator-side
 * account deactivation already uses (components/creator/SettingsPanel.tsx),
 * since both are the same kind of consequential, hard-to-notice status
 * change. `?tab=all` lands back on Creators already showing the All
 * Creators tab (see CreatorsTabs.tsx) instead of defaulting to Applications.
 */
function StatusActionSection({ creatorId, status }: { creatorId: string; status: CreatorStatus }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  if (status !== 'approved' && status !== 'rejected') return null;

  const target = status === 'approved' ? 'rejected' : 'approved';
  // Both outcomes land on the same merged list now — the dedicated
  // Approved/Archived pages were replaced by this filterable one and are
  // gone (see lib/routes.ts).
  const destination = `${ROUTES.admin.creators}?tab=all`;

  const change = () => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => reviewCreator(creatorId, target));
      if (!result) return;
      if (!result.ok) {
        setConfirmOpen(false);
        setError(result.message);
      } else {
        router.push(destination);
      }
    });
  };

  return (
    <div className={`${styles.section} u-mb-5`}>
      {status === 'approved' ? (
        <>
          <p className={styles.sectionTitle}>Archive</p>
          <p className={`${styles.groupHint} u-mb-3`}>
            Moves this creator out of the approved roster. They can be restored from Archived later.
          </p>
        </>
      ) : (
        <>
          <p className={styles.sectionTitle}>Restore</p>
          <p className={`${styles.groupHint} u-mb-3`}>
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
  languageOptions,
  equipmentOptions,
}: {
  creatorId: string;
  status: CreatorStatus;
  defaultValues: AdminCreatorEditInput;
  categories: Category[];
  contentStyles: ContentStyle[];
  languageOptions: Option[];
  equipmentOptions: Option[];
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

  const onSubmit = (values: AdminCreatorEdit) => {
    setMessage(null);
    startTransition(async () => {
      const result = await toast.action(() => updateCreatorProfile(creatorId, values));
      if (!result) return;
      setMessage({ ok: result.ok, text: result.message });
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

      <div className={`${styles.expandBody} u-mb-5`}>
        <FormField label="Full name" error={errors.fullName?.message} {...register('fullName')} />
        <FormField label="City" error={errors.city?.message} {...register('city')} />
        <FormField label="Phone / WhatsApp" type="tel" error={errors.phone?.message} {...register('phone')} />
        <FormField label="Email" type="email" error={errors.email?.message} {...register('email')} />
        <FormField label="Referred by" error={errors.referredBy?.message} {...register('referredBy')} />
      </div>

      <div className={styles.formGrid}>
        <Controller
          control={control}
          name="gender"
          render={({ field }) => (
            <SelectField
              label="Gender"
              placeholder="Not given"
              options={GENDER_OPTIONS}
              value={field.value ?? ''}
              onChange={(e) => field.onChange(e.target.value || null)}
              error={errors.gender?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="ageGroup"
          render={({ field }) => (
            <SelectField
              label="Age group"
              placeholder="Not given"
              options={AGE_GROUP_OPTIONS}
              value={field.value ?? ''}
              onChange={(e) => field.onChange(e.target.value || null)}
              error={errors.ageGroup?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="categoryIds"
          render={({ field }) => (
            <MultiSelect
              label="Categories"
              placeholder="None chosen"
              options={categoryOptions}
              value={field.value ?? []}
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
              label="Content styles"
              placeholder="None chosen"
              options={styleOptions}
              value={field.value ?? []}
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
              label="Languages"
              placeholder="None chosen"
              options={languageOptions}
              value={field.value ?? []}
              onChange={field.onChange}
              error={errors.languages?.message}
              allowOther="Add language"
            />
          )}
        />
        <Controller
          control={control}
          name="equipment"
          render={({ field }) => (
            <MultiSelect
              label="Equipment"
              placeholder="None chosen"
              options={equipmentOptions}
              value={field.value ?? []}
              onChange={field.onChange}
              error={errors.equipment?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="turnaround"
          render={({ field }) => (
            <SelectField
              label="Usual turnaround"
              placeholder="Not given"
              options={TURNAROUND_OPTIONS}
              value={field.value ?? ''}
              onChange={(e) => field.onChange(e.target.value || null)}
              error={errors.turnaround?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="rateBand"
          render={({ field }) => (
            <SelectField
              label="Rate band"
              placeholder="Not given"
              options={RATE_BAND_OPTIONS}
              value={field.value ?? ''}
              onChange={(e) => field.onChange(e.target.value || null)}
              error={errors.rateBand?.message}
            />
          )}
        />
      </div>

      <label className={styles.filterLabel} htmlFor="admin-bio">
        Bio
      </label>
      <textarea id="admin-bio" className={styles.textarea} rows={3} {...register('bio')} />

      <div className={`${styles.actions} u-mt-5`}>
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
