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
  staff,
}: {
  briefId: string;
  brandId: string;
  owner: string | null;
  staff: { email: string; name: string }[];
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
        aria-label="Run by"
      >
        <option value="">Unassigned</option>
        {staff.map((m) => (
          <option key={m.email} value={m.email}>
            {m.name}
          </option>
        ))}
      </select>
      {error && <p className={styles.queueError}>{error}</p>}
    </>
  );
}
