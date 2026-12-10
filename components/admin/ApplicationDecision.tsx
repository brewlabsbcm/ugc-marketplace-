'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/shared/useConfirm';
import { reviewCreator } from '@/app/actions/review';
import { toast } from '@/lib/toast';
import { ROUTES } from '@/lib/routes';

/**
 * Yes or no, on the application itself: what To-do's "Review application" opens.
 * After answering, the next one waiting opens, so a batch is read in one go.
 */
export default function ApplicationDecision({ creatorId, name, nextId }: { creatorId: string; name: string; nextId: string | null }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [confirm, dialog] = useConfirm();
  const answer = (status: 'approved' | 'rejected') =>
    confirm(
      status === 'approved'
        ? { title: `Approve ${name}?`, message: `${name} is emailed a link to set a password, and can then apply to briefs.`, confirmLabel: 'Approve and email them' }
        : { title: `Reject ${name}?`, message: `${name} is emailed that BCN can’t take them on right now. You can approve them later.`, confirmLabel: 'Reject and email them', danger: true },
      () =>
        start(async () => {
          const r = await toast.action(() => reviewCreator(creatorId, status));
          if (!r?.ok) return;
          router.push(nextId ? `${ROUTES.admin.creators}/${nextId}` : ROUTES.admin.inbox);
          router.refresh();
        })
    );
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
      <p className="text-sm font-medium">Take {name.split(' ')[0]} on?</p>
      <div className="flex gap-2">
        <Button size="sm" disabled={busy} onClick={() => answer('approved')}>
          Approve
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => answer('rejected')}>
          Reject
        </Button>
      </div>
      {dialog}
    </div>
  );
}
