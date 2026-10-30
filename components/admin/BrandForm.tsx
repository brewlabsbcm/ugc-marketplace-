'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { TriangleAlert } from 'lucide-react';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { createBrand, updateBrand, resetBrandPassword } from '@/app/actions/brand';
import { useConfirm } from '@/components/shared/useConfirm';
import type { BrandStatus } from '@/lib/types';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

export default function BrandForm({
  mode,
  brandId,
  initialValues,
}: {
  mode: 'create' | 'edit';
  brandId?: string;
  initialValues?: { name: string; contactEmail: string; contactPhone: string; status: BrandStatus };
}) {
  const router = useRouter();
  const [name, setName] = useState(initialValues?.name ?? '');
  const [contactEmail, setContactEmail] = useState(initialValues?.contactEmail ?? '');
  const [contactPhone, setContactPhone] = useState(initialValues?.contactPhone ?? '');
  const [status, setStatus] = useState<BrandStatus>(initialValues?.status ?? 'active');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loginCopied, setLoginCopied] = useState(false);
  const [isSaving, startSaving] = useTransition();
  const [isResetting, startResetting] = useTransition();
  const [isTogglingStatus, startTogglingStatus] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const saveDetails = () => {
    setError('');
    setNotice('');
    startSaving(async () => {
      if (mode === 'create') {
        const result = await createBrand({ name, contactEmail, contactPhone, status, password });
        if (!result.ok) setError(result.message);
        else if (result.brandId) router.push(`${ROUTES.admin.brands}/${result.brandId}`);
        return;
      }

      const result = await updateBrand(brandId!, { name, contactEmail, contactPhone, status });
      if (!result.ok) setError(result.message);
      else setNotice(result.message);
    });
  };

  const toggleStatus = () => {
    if (!brandId) return;
    setError('');
    setNotice('');
    const next: BrandStatus = status === 'active' ? 'inactive' : 'active';
    startTogglingStatus(async () => {
      const result = await updateBrand(brandId, { name, contactEmail, contactPhone, status: next });
      if (!result.ok) setError(result.message);
      else {
        setStatus(next);
        setNotice(next === 'inactive' ? 'Brand archived — login blocked.' : 'Brand reactivated.');
      }
    });
  };

  const resetPassword = () => {
    if (!brandId || !newPassword) return;
    setError('');
    setNotice('');
    startResetting(async () => {
      const result = await resetBrandPassword(brandId, newPassword);
      if (!result.ok) setError(result.message);
      else {
        setNotice(result.message);
        setNewPassword('');
      }
    });
  };

  const copyLogin = async () => {
    const url = `${window.location.origin}${ROUTES.brand.login}`;
    const lines = [
      `Log in at ${url}`,
      `Email: ${contactEmail}`,
      newPassword ? `Password: ${newPassword}` : 'Password: (the one we shared with you separately)',
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setLoginCopied(true);
    setTimeout(() => setLoginCopied(false), 2000);
  };

  const isPending = isSaving || isResetting || isTogglingStatus;

  return (
    <div>
      {error && <p className={styles.queueError}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk}>{notice}</p>}

      <div className={styles.card}>
        <p className={styles.cardTitle}>Brand details</p>

        {mode === 'create' && (
          <p className={styles.muted} style={{ marginBottom: '1.2rem' }}>
            Brands can now create their own account at /brand/signup — most don&rsquo;t need this form any more.
            Use it only for a white-glove setup where you&rsquo;d rather hand someone a ready-made login yourself.
          </p>
        )}

        <div className={styles.expandBody} style={{ marginBottom: mode === 'create' ? '1.4rem' : 0 }}>
          <FormField label="Brand name" value={name} onChange={(e) => setName(e.target.value)} disabled={isPending} />
          <FormField
            label="Contact email (also the login)"
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            disabled={isPending}
          />
          <FormField
            label="Contact phone"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            disabled={isPending}
          />
        </div>

        {mode === 'create' && (
          <div style={{ marginBottom: '1.4rem' }}>
            <FormField
              label="Initial password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isPending}
            />
          </div>
        )}

        <div className={styles.actions} style={{ marginTop: '1.4rem' }}>
          <Button
            variant="primary"
            disabled={isPending}
            onClick={() =>
              mode === 'create'
                ? confirm(
                    {
                      title: `Create a brand account for ${name.trim() || 'this brand'}?`,
                      message: `A login is created for ${contactEmail.trim() || 'their email'} with the password you set. Share it with them yourself.`,
                      confirmLabel: 'Create brand',
                    },
                    saveDetails
                  )
                : saveDetails()
            }
          >
            {mode === 'create' ? (isSaving ? 'Creating' : 'Create brand') : isSaving ? 'Saving' : 'Save details'}
          </Button>
          {mode === 'edit' && (
            <Button variant="ghost" href={ROUTES.admin.brands}>
              Back to brands
            </Button>
          )}
        </div>
      </div>

      {mode === 'edit' && (
        <>
          <div className={styles.card}>
            <p className={styles.cardTitle}>Account &amp; login</p>

            <div className={styles.filterBar} style={{ marginBottom: '1.6rem' }}>
              <StatusPill status={status} />
              <Button
                variant="ghost"
                size="small"
                disabled={isPending}
                onClick={() =>
                  confirm(
                    status === 'active'
                      ? {
                          title: `Archive ${name}?`,
                          message: 'Their login is blocked straight away. You can reactivate them later.',
                          confirmLabel: 'Archive brand',
                          danger: true,
                        }
                      : {
                          title: `Reactivate ${name}?`,
                          message: 'They can log in again straight away.',
                          confirmLabel: 'Reactivate',
                        },
                    toggleStatus
                  )
                }
              >
                {isTogglingStatus ? 'Updating' : status === 'active' ? 'Archive brand' : 'Reactivate brand'}
              </Button>
              {status === 'inactive' && <span className={styles.muted}>Login is blocked while archived.</span>}
            </div>

            <fieldset className={styles.group} style={{ margin: 0 }}>
              <legend className={styles.groupLabel}>Share login details</legend>
              <p className={styles.muted} style={{ marginBottom: '0.6rem' }}>
                Copies the login link and email to your clipboard, to send the brand yourself (WhatsApp, email, however).{' '}
                {newPassword
                  ? 'Includes the password you just set above.'
                  : "Doesn't include a password — share that separately."}
              </p>
              <Button variant="ghost" size="small" onClick={copyLogin}>
                {loginCopied ? 'Copied' : 'Copy login info'}
              </Button>
            </fieldset>
          </div>

          <div className={styles.card}>
            <p className={styles.cardTitle}>Security</p>

            <fieldset className={styles.group} style={{ margin: 0 }}>
              <legend className={styles.groupLabel}>Reset the brand&rsquo;s password</legend>

              <div className={styles.warningBox}>
                <TriangleAlert size={15} aria-hidden="true" />
                <span>
                  Setting a new password below changes their login <strong>immediately</strong> — they have no
                  self-serve reset, so this is the only way in until you share it with them.
                </span>
              </div>

              <div className={styles.filterBar} style={{ marginTop: '0.9rem', marginBottom: 0 }}>
                <FormField
                  label="New password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={isPending}
                />
                <Button
                  variant="secondary"
                  size="small"
                  disabled={isPending || !newPassword}
                  onClick={() =>
                    confirm(
                      {
                        title: `Change ${name}'s password?`,
                        message: 'Their old password stops working immediately. Share the new one with them.',
                        confirmLabel: 'Set new password',
                        danger: true,
                      },
                      resetPassword
                    )
                  }
                >
                  {isResetting ? 'Setting' : 'Set new password'}
                </Button>
              </div>
            </fieldset>
          </div>
        </>
      )}
      {confirmDialog}
    </div>
  );
}
