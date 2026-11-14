'use client';

import { useState, useTransition } from 'react';
import { setBriefOwner } from '@/app/actions/brief';
import styles from './admin.module.css';
import { toast } from '@/lib/toast';

/** Who at BCN runs this brief. Internal only, so it saves on change; the
 *  timeline records who changed it. */
export default function BriefOwnerSelect({
  briefId,
  brandId,
  owner,
  admins,
}: {
  briefId: string;
  brandId: string;
  owner: string | null;
  admins: readonly string[];
}) {
  const [value, setValue] = useState(owner ?? '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const change = (next: string) => {
    const previous = value;
    setValue(next);
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => setBriefOwner(briefId, brandId, next));
      if (!result) return;
      if (!result.ok) {
        setValue(previous);
        setError(result.message);
      }
    });
  };

  return (
    <>
      <select
        className={styles.filterSelect}
        value={value}
        onChange={(e) => change(e.target.value)}
        disabled={isPending}
        aria-label="Owner"
      >
        <option value="">Unassigned</option>
        {admins.map((email) => (
          <option key={email} value={email}>
            {email.split('@')[0].replace(/^\w/, (c) => c.toUpperCase())}
          </option>
        ))}
      </select>
      {error && <p className={styles.queueError}>{error}</p>}
    </>
  );
}
