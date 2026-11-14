'use client';

import { useTransition } from 'react';
import { disconnectInstagram } from '@/app/actions/instagram';
import { useConfirm } from './useConfirm';
import { toast } from '@/lib/toast';
import styles from './InstagramVerify.module.css';

/** Disconnect Instagram, on the creator's own profile only. */
export default function InstagramDisconnect() {
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  return (
    <>
      <button
        type="button"
        className={styles.again}
        disabled={isPending}
        onClick={() =>
          confirm(
            {
              title: 'Disconnect Instagram?',
              message: 'BCN deletes your verified numbers and stops reading them. You can connect again any time.',
              confirmLabel: 'Disconnect',
            },
            () => startTransition(async () => void toast.action(() => disconnectInstagram()))
          )
        }
      >
        {isPending ? 'Disconnecting' : 'Disconnect Instagram'}
      </button>
      {confirmDialog}
    </>
  );
}
