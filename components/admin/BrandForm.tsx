'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { createBrand, updateBrand, resetBrandPassword, deleteBrand } from '@/app/actions/brand';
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
  const [isDeleting, startDeleting] = useTransition();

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

  const remove = () => {
    if (!brandId) return;
    if (!window.confirm(`Delete ${name}? This removes their login and every brief they have.`)) return;
    startDeleting(async () => {
      const result = await deleteBrand(brandId);
      if (!result.ok) setError(result.message);
      else router.push(ROUTES.admin.brands);
    });
  };

  const isPending = isSaving || isResetting || isDeleting;

  return (
    <div>
      {error && <p className={styles.queueError}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk}>{notice}</p>}

      <div className={styles.expandBody} style={{ marginBottom: '1.4rem' }}>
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

      <div className={styles.filterBar} style={{ marginBottom: '1.4rem' }}>
        <label className={styles.filterLabel} htmlFor="brand-status">
          Status
        </label>
        <select
          id="brand-status"
          className={styles.filterSelect}
          value={status}
          onChange={(e) => setStatus(e.target.value as BrandStatus)}
          disabled={isPending}
        >
          <option value="active">Active</option>
          <option value="inactive">Inactive (login blocked)</option>
        </select>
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

      <div className={styles.actions} style={{ marginBottom: mode === 'edit' ? '2rem' : 0 }}>
        <Button variant="primary" disabled={isPending} onClick={saveDetails}>
          {mode === 'create' ? (isSaving ? 'Creating' : 'Create brand') : isSaving ? 'Saving' : 'Save details'}
        </Button>
        {mode === 'edit' && (
          <Button variant="ghost" href={ROUTES.admin.brands}>
            Back to brands
          </Button>
        )}
      </div>

      {mode === 'edit' && (
        <>
          <div className={styles.filterBar} style={{ marginBottom: '2rem' }}>
            <FormField
              label="Reset password"
              type="password"
              placeholder="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={isPending}
            />
            <Button variant="secondary" size="small" disabled={isPending || !newPassword} onClick={resetPassword}>
              {isResetting ? 'Resetting' : 'Reset password'}
            </Button>
          </div>

          <div className={styles.actions} style={{ marginBottom: '2rem' }}>
            <Button variant="ghost" size="small" onClick={copyLogin}>
              {loginCopied ? 'Copied' : 'Copy login info'}
            </Button>
            <span className={styles.muted}>
              {newPassword ? 'Includes the password above.' : "Includes email and the login link, not a password."}
            </span>
          </div>

          <div className={styles.actions}>
            <Button variant="danger" disabled={isPending} onClick={remove}>
              {isDeleting ? 'Deleting' : 'Delete brand'}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
