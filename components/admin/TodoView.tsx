'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDownIcon } from '@radix-ui/react-icons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { answerCampaignTransfer } from '@/app/actions/transfers';
import { toast } from '@/lib/toast';
import { ageLabel } from '@/lib/inbox';
import type { TodoRow, TodoView as TodoData } from '@/lib/todo';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';

function Row({ row }: { row: TodoRow }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const late = row.group === 'overdue';
  const answer = (a: 'accept' | 'decline') =>
    start(async () => {
      const r = await toast.action(() => answerCampaignTransfer(row.transferId!, a));
      if (r?.ok) router.refresh();
    });
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-3 last:border-b-0">
      <div className="min-w-0 flex-1 basis-64">
        <p className="truncate text-sm font-medium">{row.title}</p>
        <p className="truncate text-[13px] text-muted-foreground">{row.where}</p>
      </div>
      <p className={cn('w-24 shrink-0 text-[13px]', late ? 'font-medium text-[var(--danger)]' : 'text-muted-foreground')}>
        {late ? `${row.overdueDays} day${row.overdueDays === 1 ? '' : 's'} late` : `Waited ${ageLabel(row.ageDays).toLowerCase()}`}
      </p>
      {row.transferId && row.group === 'decide' ? (
        <div className="flex gap-2">
          <Button size="sm" disabled={pending} onClick={() => answer('accept')}>
            Accept
          </Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => answer('decline')}>
            Decline
          </Button>
        </div>
      ) : (
        <Button size="sm" variant={late ? 'default' : 'outline'} asChild>
          <Link href={row.href}>{row.button}</Link>
        </Button>
      )}
    </li>
  );
}

function Section({ title, rows, tone }: { title: string; rows: TodoRow[]; tone?: 'late' }) {
  if (rows.length === 0) return null;
  return (
    <section aria-label={title} className="panel-fade">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        {title}
        <Badge className={cn(tone === 'late' ? 'bg-[var(--danger-wash)] text-[var(--danger)]' : 'bg-secondary text-foreground')}>{rows.length}</Badge>
      </h2>
      <ul className="overflow-hidden rounded-lg border bg-card">
        {rows.map((r) => (
          <Row key={r.key} row={r} />
        ))}
      </ul>
    </section>
  );
}

/** The To-do screen: Overdue, Decide now, and Waiting on others (collapsed). No tabs, no filters. */
export default function TodoView({ todo, canStart = false }: { todo: TodoData; canStart?: boolean }) {
  const [open, setOpen] = useState(false);
  const empty = todo.count === 0;
  return (
    <div className="flex flex-col gap-6">
      {empty && (
        <div className="rounded-lg border bg-card px-4 py-10 text-center">
          <p className="text-sm font-medium">Nothing needs you right now.</p>
          {canStart && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button size="sm" asChild>
                <Link href={ROUTES.admin.newCampaign}>New campaign</Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link href={`${ROUTES.admin.brands}/new`}>Add a brand</Link>
              </Button>
            </div>
          )}
        </div>
      )}
      <Section title="Overdue" rows={todo.overdue} tone="late" />
      <Section title="Decide now" rows={todo.decide} />
      {todo.waiting.length > 0 && (
        <Collapsible open={open} onOpenChange={setOpen}>
          <CollapsibleTrigger className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            Waiting on others
            <span className="text-xs font-normal">{todo.waiting.length}</span>
            <ChevronDownIcon className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="overflow-hidden rounded-lg border bg-card">
              {todo.waiting.map((r) => (
                <Row key={r.key} row={r} />
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}
