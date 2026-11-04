'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { inviteCreator } from '@/app/actions/admin-creator';
import styles from './admin.module.css';

/** For creators BCN added from its own records, who have no login yet. */
export default function InviteCreatorButton({ creatorId, name, email }: { creatorId: string; name: string; email: string | null }) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [isPending, startTransition] = useTransition();
  const [note, setNote] = useState<{ ok: boolean; message: string } | null>(null);

  if (!email) return <span className={styles.muted}>No login yet · add an email to invite</span>;

  return (
    <>
      {confirmDialog}
      <Button
        variant="primary"
        size="small"
        disabled={isPending}
        onClick={() =>
          confirm(
            {
              title: `Invite ${name} to the platform?`,
              message: `${email} gets an email to set a password. Then they can sign in and see their campaigns, scripts, videos and payments.`,
              confirmLabel: 'Send invite',
            },
            () =>
              startTransition(async () => {
                const result = await inviteCreator(creatorId);
                setNote(result);
                if (result.ok) router.refresh();
              })
          )
        }
      >
        Invite to platform
      </Button>
      {note && <span className={note.ok ? styles.muted : styles.queueError}>{note.message}</span>}
    </>
  );
}
