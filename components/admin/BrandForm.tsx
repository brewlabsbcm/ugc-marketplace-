'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Mail } from 'lucide-react';
import FormField from '@/components/shared/FormField';
import PhoneField from '@/components/shared/PhoneField';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { createBrand, sendBrandAccessLink, updateBrand } from '@/app/actions/brand';
import { useConfirm } from '@/components/shared/useConfirm';
import { useUnsavedChanges } from '@/lib/useUnsavedChanges';
import { toast } from '@/lib/toast';
import type { BrandStatus } from '@/lib/types';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

/**
 * Adding a brand BCN works with, or editing one. BCN never sets or sees a
 * brand's password: the brand is emailed a link to choose their own, now
 * or later from their page.
 */
export default function BrandForm({
  mode,
  brandId,
  initialValues,
  hasPassword,
}: {
  mode: 'create' | 'edit';
  brandId?: string;
  initialValues?: { name: string; contactEmail: string; contactPhone: string; status: BrandStatus };
  /** Edit only: whether the brand has set a password yet. */
  hasPassword?: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialValues?.name ?? '');
  const [contactEmail, setContactEmail] = useState(initialValues?.contactEmail ?? '');
  const [contactPhone, setContactPhone] = useState(initialValues?.contactPhone ?? '');
  const [status, setStatus] = useState<BrandStatus>(initialValues?.status ?? 'active');
  const [sendInvite, setSendInvite] = useState(true);
  const [isSaving, startSaving] = useTransition();
  const [isSending, startSending] = useTransition();
  const [isToggling, startToggling] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const dirty =
    name !== (initialValues?.name ?? '') ||
    contactEmail !== (initialValues?.contactEmail ?? '') ||
    contactPhone !== (initialValues?.contactPhone ?? '');
  useUnsavedChanges(dirty && !isSaving);

  const save = () =>
    startSaving(async () => {
      if (mode === 'create') {
        const result = await toast.action(() => createBrand({ name, contactEmail, contactPhone, sendInvite }));
        if (result?.ok && result.brandId) router.push(`${ROUTES.admin.brands}/${result.brandId}`);
        return;
      }
      await toast.action(() => updateBrand(brandId!, { name, contactEmail, contactPhone, status }));
    });

  const toggleStatus = () => {
    if (!brandId) return;
    const next: BrandStatus = status === 'active' ? 'inactive' : 'active';
    startToggling(async () => {
      const result = await toast.action(() => updateBrand(brandId, { name, contactEmail, contactPhone, status: next }));
      if (result?.ok) setStatus(next);
    });
  };

  const sendLink = () => brandId && startSending(async () => void (await toast.action(() => sendBrandAccessLink(brandId))));

  const isPending = isSaving || isSending || isToggling;

  return (
    <div>
      <div className={styles.card}>
        <p className={styles.cardTitle}>{mode === 'create' ? 'Brand details' : 'Details'}</p>
        {mode === 'create' && (
          <p className={`${styles.muted} u-mb-4`}>
            For a brand BCN already works with. New brands can also sign up themselves from the website.
          </p>
        )}

        <div className={styles.formGrid}>
          <FormField label="Brand name" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} disabled={isPending} />
          <FormField
            label="Login email"
            type="email"
            // Not "email": the browser would fill in the admin's own address.
            autoComplete="off"
            name="brand-login-email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            disabled={isPending}
          />
          <PhoneField label="Phone (optional)" value={contactPhone} onChange={setContactPhone} />
        </div>

        {mode === 'create' && (
          <label className={styles.inviteRow}>
            <input type="checkbox" checked={sendInvite} onChange={(e) => setSendInvite(e.target.checked)} disabled={isPending} />
            <span>
              <strong>Email them an invite now</strong>
              <span className={styles.muted}> A link to set their own password. Untick to send it later from their page.</span>
            </span>
          </label>
        )}

        <div className={`${styles.actions} u-mt-5`}>
          <Button
            variant="primary"
            disabled={isPending}
            onClick={() =>
              mode === 'create'
                ? confirm(
                    {
                      title: `Add ${name.trim() || 'this brand'}?`,
                      message: sendInvite
                        ? `${contactEmail.trim() || 'Their email'} gets a link to set a password and log in.`
                        : 'Their login is created without a password. Send the invite from their page when you’re ready.',
                      confirmLabel: 'Add brand',
                    },
                    save
                  )
                : save()
            }
          >
            {mode === 'create' ? (isSaving ? 'Adding' : 'Add brand') : isSaving ? 'Saving' : 'Save details'}
          </Button>
        </div>
      </div>

      {mode === 'edit' && (
        <div className={styles.card}>
          <p className={styles.cardTitle}>Login</p>
          <div className={`${styles.filterBar} u-mb-4`}>
            <StatusPill status={status} />
            <span className={styles.muted}>
              {status === 'inactive'
                ? 'Turned off: they can’t log in.'
                : hasPassword
                  ? 'They have set a password.'
                  : 'They haven’t set a password yet.'}
            </span>
          </div>
          <div className={styles.actions}>
            {status === 'active' && (
              <Button variant="secondary" size="small" disabled={isPending} onClick={sendLink}>
                <Mail size={15} aria-hidden="true" />
                {isSending ? 'Sending' : hasPassword ? 'Email a password reset link' : 'Email the invite again'}
              </Button>
            )}
            <Button
              variant="ghost"
              size="small"
              disabled={isPending}
              onClick={() =>
                confirm(
                  status === 'active'
                    ? {
                        title: `Turn off ${name}?`,
                        message: 'Their login stops working straight away. Their briefs stay. You can turn them back on any time.',
                        confirmLabel: 'Turn off',
                        danger: true,
                      }
                    : {
                        title: `Turn ${name} back on?`,
                        message: 'They can log in again straight away.',
                        confirmLabel: 'Turn on',
                      },
                  toggleStatus
                )
              }
            >
              {isToggling ? 'Updating' : status === 'active' ? 'Turn off brand' : 'Turn brand back on'}
            </Button>
          </div>
        </div>
      )}
      {confirmDialog}
    </div>
  );
}
