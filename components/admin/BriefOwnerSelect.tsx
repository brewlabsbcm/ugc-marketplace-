'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { setBriefOwner } from '@/app/actions/brief';
import styles from './admin.module.css';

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
  const router = useRouter();
  const [value, setValue] = useState(owner ?? '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const change = (next: string) => {
    const previous = value;
    setValue(next);
    setError('');
    startTransition(async () => {
      const result = await setBriefOwner(briefId, brandId, next);
      if (!result.ok) {
        setValue(previous);
        setError(result.message);
      } else router.refresh();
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
