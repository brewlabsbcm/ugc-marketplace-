'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  giveMoreDays,
  ignoreBrandComments,
  openPaidRevision,
  proposeAdRightsExtension,
  recordExtensionPayment,
  reportProductProblem,
  withdrawAdRightsExtension,
} from '@/app/actions/exceptions';
import { toast } from '@/lib/toast';
import { cn, formatDate } from '@/lib/utils';
import { todayIST } from '@/lib/dates';
import type { ScheduleRow } from '@/lib/domain/schedule';
import type { CreatorExtras } from '@/lib/data/creatorExtras';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const STATE_TEXT: Record<ScheduleRow['state'], string> = { done: 'Done', ok: '', reminder: 'Due tomorrow', late: 'Late', frozen: 'On hold' };

type Run = (fn: () => Promise<{ ok: boolean; message: string }>, after?: () => void) => void;

function useRun(): [boolean, Run] {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run: Run = (fn, after) =>
    start(async () => {
      const r = await toast.action(fn);
      if (r?.ok) {
        after?.();
        router.refresh();
      }
    });
  return [pending, run];
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{children}</h3>;
}

/** Their steps and dates, with the one thing BCN can do about them: give more days. */
function Dates({ rows, briefId, creatorId, extraDays }: { rows: ScheduleRow[]; briefId: string; creatorId: string; extraDays: number }) {
  const [pending, run] = useRun();
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState('3');
  if (!rows.length) return <p className="text-sm text-muted-foreground">No dates yet. Set a final delivery date under Money and dates.</p>;
  return (
    <div className="grid gap-2">
      <Heading>Dates{extraDays ? ` (includes ${extraDays} extra days)` : ''}</Heading>
      <ul className="grid gap-1 text-sm">
        {rows.map((r) => (
          <li key={r.step} className="flex items-center justify-between gap-3">
            <span className={cn(r.state === 'done' && 'text-muted-foreground')}>{r.label}</span>
            <span className={cn('tabular-nums', r.state === 'late' && 'font-semibold text-[var(--danger)]', r.state === 'done' && 'text-muted-foreground')}>
              {r.state === 'done' ? 'Done' : `${formatDate(r.due)}${STATE_TEXT[r.state] ? ` · ${STATE_TEXT[r.state]}` : ''}`}
            </span>
          </li>
        ))}
      </ul>
      {!open ? (
        <Button variant="link" size="sm" className="h-auto justify-self-start px-0" onClick={() => setOpen(true)}>
          Give more days
        </Button>
      ) : (
        <div className="flex items-end gap-2">
          <div className="grid gap-1">
            <Label htmlFor="cs-days">Extra days</Label>
            <Input id="cs-days" className="w-24" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} />
          </div>
          <Button size="sm" disabled={pending} onClick={() => run(() => giveMoreDays(briefId, creatorId, days), () => setOpen(false))}>
            Move their dates
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}

function ProductProblem({ briefId, creatorId, problem }: { briefId: string; creatorId: string; problem: CreatorExtras['problem'] }) {
  const [pending, run] = useRun();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<'late' | 'lost' | 'damaged'>('late');
  const [note, setNote] = useState('');
  const [days, setDays] = useState('5');
  return (
    <div className="grid gap-2">
      <Heading>Product</Heading>
      {problem && (
        <p className="text-sm text-[var(--danger)]">
          Marked {problem.kind}
          {problem.note ? `: ${problem.note}` : ''}
        </p>
      )}
      {!open ? (
        <Button variant="link" size="sm" className="h-auto justify-self-start px-0" onClick={() => setOpen(true)}>
          Late, lost or damaged?
        </Button>
      ) : (
        <div className="grid gap-2">
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1">
              <Label htmlFor="cs-kind">What happened</Label>
              <Select value={kind} onValueChange={(v) => setKind(v as typeof kind)}>
                <SelectTrigger id="cs-kind">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="late">Late</SelectItem>
                  <SelectItem value="lost">Lost</SelectItem>
                  <SelectItem value="damaged">Damaged</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="cs-pdays">Move their dates by (days)</Label>
              <Input id="cs-pdays" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} />
            </div>
          </div>
          <Input aria-label="Note" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex gap-2">
            <Button size="sm" disabled={pending} onClick={() => run(() => reportProductProblem({ briefId, creatorId, kind, note, extra: days }), () => setOpen(false))}>
              {kind === 'late' ? 'Mark late' : 'Mark and send again'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function CommentAfterApproval({ comment }: { comment: CreatorExtras['comments'][number] }) {
  const [pending, run] = useRun();
  const [open, setOpen] = useState(false);
  const [fee, setFee] = useState('');
  const [note, setNote] = useState(comment.body);
  return (
    <li className="grid gap-2 rounded-md border p-3">
      <p className="text-sm">“{comment.body}”</p>
      {!open ? (
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => ignoreBrandComments(comment.deliverableId))}>
            Leave as it is
          </Button>
          <Button size="sm" onClick={() => setOpen(true)}>
            Open a paid revision
          </Button>
        </div>
      ) : (
        <div className="grid gap-2">
          <div className="grid gap-1">
            <Label htmlFor={`pr-note-${comment.deliverableId}`}>What the creator should change</Label>
            <Textarea id={`pr-note-${comment.deliverableId}`} value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor={`pr-fee-${comment.deliverableId}`}>Pays (₹)</Label>
            <Input id={`pr-fee-${comment.deliverableId}`} className="w-40" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <Button size="sm" disabled={pending || !fee.trim()} onClick={() => run(() => openPaidRevision(comment.deliverableId, fee, note), () => setOpen(false))}>
              Send back to the creator
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

function ExtensionPayment({ extensionId, fee }: { extensionId: string; fee: number }) {
  const [pending, run] = useRun();
  const [paidOn, setPaidOn] = useState(() => todayIST());
  const [utr, setUtr] = useState('');
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="grid gap-1">
        <Label htmlFor={`xp-date-${extensionId}`}>Paid on</Label>
        <Input id={`xp-date-${extensionId}`} type="date" max={todayIST()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
      </div>
      <div className="grid gap-1">
        <Label htmlFor={`xp-utr-${extensionId}`}>UTR</Label>
        <Input id={`xp-utr-${extensionId}`} value={utr} onChange={(e) => setUtr(e.target.value)} />
      </div>
      <Button size="sm" disabled={pending || utr.trim().length < 4} onClick={() => run(() => recordExtensionPayment({ extensionId, paidOn, reference: utr }))}>
        Mark {inr(fee)} paid
      </Button>
    </div>
  );
}

function AdRights({ briefId, creatorId, rights, canRun, canPay }: { briefId: string; creatorId: string; rights: NonNullable<CreatorExtras['adRights']>; canRun: boolean; canPay: boolean }) {
  const [pending, run] = useRun();
  const [open, setOpen] = useState(false);
  const [months, setMonths] = useState('3');
  const [fee, setFee] = useState('');
  const waiting = rights.extensions.some((e) => e.state === 'proposed');
  return (
    <div className="grid gap-2">
      <Heading>Ad rights</Heading>
      <p className="text-sm">
        {rights.months} month{rights.months === 1 ? '' : 's'}.{' '}
        {rights.expiresOn ? <strong>Ends {formatDate(rights.expiresOn)}.</strong> : 'Starts when all their videos are approved.'}
      </p>
      {rights.extensions
        .filter((e) => e.state !== 'withdrawn')
        .map((e) => (
          <div key={e.id} className="grid gap-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span>
                {e.months} more months, {inr(e.fee)}
              </span>
              <span className="text-muted-foreground">{e.state === 'proposed' ? 'Waiting for the creator' : e.state === 'declined' ? 'Declined' : e.paidOn ? `Paid ${formatDate(e.paidOn)}` : 'Agreed, to pay'}</span>
            </div>
            {e.state === 'proposed' && canRun && (
              <Button size="sm" variant="ghost" className="justify-self-start" disabled={pending} onClick={() => run(() => withdrawAdRightsExtension(e.id))}>
                Withdraw
              </Button>
            )}
            {e.state === 'accepted' && !e.paidOn && canPay && <ExtensionPayment extensionId={e.id} fee={e.fee} />}
          </div>
        ))}
      {canRun &&
        // There is nothing to extend until the rights have started.
        rights.expiresOn &&
        !waiting &&
        (!open ? (
          <Button variant="link" size="sm" className="h-auto justify-self-start px-0" onClick={() => setOpen(true)}>
            Extend ad rights
          </Button>
        ) : (
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid gap-1">
              <Label htmlFor="cs-months">For</Label>
              <Select value={months} onValueChange={setMonths}>
                <SelectTrigger id="cs-months" className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 3, 6, 12].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} month{n === 1 ? '' : 's'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="cs-fee">Pays (₹)</Label>
              <Input id="cs-fee" className="w-28" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} />
            </div>
            <Button size="sm" disabled={pending || !fee.trim()} onClick={() => run(() => proposeAdRightsExtension({ briefId, creatorId, months, fee }), () => setOpen(false))}>
              Ask the creator
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        ))}
    </div>
  );
}

export default function CreatorSituations({
  briefId,
  creatorId,
  extras,
  schedule,
  productShipped,
  open,
  canRun,
  canPay,
}: {
  /** The owner or a Super Admin: may act on comments and ad rights. */
  canRun: boolean;
  briefId: string;
  creatorId: string;
  extras: CreatorExtras;
  schedule: ScheduleRow[];
  /** A product is on this brief and has left BCN. */
  productShipped: boolean;
  /** The campaign is still running. */
  open: boolean;
  canPay: boolean;
}) {
  return (
    <div className="grid gap-5">
      {canRun && extras.comments.length > 0 && (
        <div className="grid gap-2">
          <Heading>Brand comments after approval</Heading>
          <ul className="grid gap-2">
            {extras.comments.map((c) => (
              <CommentAfterApproval key={`${c.deliverableId}-${c.at}`} comment={c} />
            ))}
          </ul>
        </div>
      )}
      {open && <Dates rows={schedule} briefId={briefId} creatorId={creatorId} extraDays={extras.extraDays} />}
      {open && productShipped && <ProductProblem briefId={briefId} creatorId={creatorId} problem={extras.problem} />}
      {extras.adRights && <AdRights briefId={briefId} creatorId={creatorId} rights={extras.adRights} canRun={canRun} canPay={canPay} />}
    </div>
  );
}
