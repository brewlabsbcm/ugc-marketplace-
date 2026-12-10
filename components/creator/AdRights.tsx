'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { answerAdRightsExtension } from '@/app/actions/exceptions';
import { toast } from '@/lib/toast';
import { useConfirm } from '@/components/shared/useConfirm';
import { formatDate } from '@/lib/utils';
import type { MyAdRights } from '@/lib/data/creatorRights';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const months = (n: number) => `${n} month${n === 1 ? '' : 's'}`;

/** The creator's ad rights: when they end, and any request to run them longer. */
export default function AdRights({ rights }: { rights: MyAdRights[] }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [confirm, dialog] = useConfirm();
  if (!rights.length) return null;
  const answer = (id: string, accept: boolean) =>
    start(async () => {
      const r = await toast.action(() => answerAdRightsExtension(id, accept));
      if (r?.ok) router.refresh();
    });
  return (
    <section aria-label="Ad rights" className="mt-6 grid gap-3">
      <h2 className="text-sm font-semibold">Ad rights</h2>
      <ul className="grid gap-3">
        {rights.map((r) => (
          <li key={r.briefId} className="grid gap-2 rounded-lg border bg-card p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-medium">{r.briefTitle}</span>
              <span className="text-muted-foreground">
                {months(r.months)}
                {r.endsOn ? `, ends ${formatDate(r.endsOn)}` : ', starts when your videos are approved'}
              </span>
            </div>
            {r.extensions.map((e) =>
              e.state === 'proposed' ? (
                <div key={e.id} className="grid gap-2 rounded-md border p-3">
                  <p>
                    BCN asks for <strong>{months(e.months)} more</strong> and pays <strong>{inr(e.fee)}</strong>.
                  </p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => confirm({ title: `Agree to ${months(e.months)} more for ${inr(e.fee)}?`, message: 'The brand may keep using your video in ads for that time.', confirmLabel: 'I agree' }, () => answer(e.id, true))}
                    >
                      Accept {inr(e.fee)}
                    </Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => answer(e.id, false)}>
                      Decline
                    </Button>
                  </div>
                </div>
              ) : (
                <p key={e.id} className="text-muted-foreground">
                  {months(e.months)} more for {inr(e.fee)}: {e.state === 'declined' ? 'you declined' : e.paidOn ? `paid ${formatDate(e.paidOn)}${e.reference ? `, UTR ${e.reference}` : ''}` : 'agreed, BCN will pay you'}
                </p>
              )
            )}
          </li>
        ))}
      </ul>
      {dialog}
    </section>
  );
}
