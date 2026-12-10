'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDownIcon } from '@radix-ui/react-icons';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import DocPreview from '@/components/shared/DocPreview';
import { respondToApproval } from '@/app/actions/approvals';
import { answerScript } from '@/app/actions/brand-scripts';
import { toast } from '@/lib/toast';
import { cn, formatDate } from '@/lib/utils';
import { pieceNumbered } from '@/lib/pieces';
import { CreatorDetail } from './BrandBriefParts';
import type { BrandApprovalView, BrandScriptView } from '@/lib/data/approvals';
import type { BrandCreatorProfile } from '@/lib/data/brandCreators';

function useRun() {
  const router = useRouter();
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await toast.action(fn);
      if (r?.ok) router.refresh();
    });
  return [busy, run] as const;
}

/** Approve, or say why not. Saying no always needs words, so BCN knows what to do next. */
function Answer({ yes, no, prompt, busy, onYes, onNo }: { yes: string; no: string; prompt: string; busy: boolean; onYes: () => void; onNo: (reason: string) => void }) {
  const [saying, setSaying] = useState(false);
  const [reason, setReason] = useState('');
  if (saying)
    return (
      <div className="grid gap-2">
        <Textarea autoFocus rows={2} maxLength={1000} placeholder={prompt} aria-label={prompt} value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="destructive" disabled={busy || reason.trim().length < 3} onClick={() => onNo(reason)}>
            {no}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSaying(false)}>
            Back
          </Button>
        </div>
      </div>
    );
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" disabled={busy} onClick={onYes}>
        {yes}
      </Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => setSaying(true)}>
        {no}
      </Button>
    </div>
  );
}

function CreatorCard({ approval, profile }: { approval: BrandApprovalView; profile?: BrandCreatorProfile }) {
  const [busy, run] = useRun();
  return (
    <li className="flex flex-col gap-3 rounded-lg border bg-card p-4">
      <h3 className="text-base font-semibold">{approval.creatorName}</h3>
      {approval.details && <p className="text-sm text-muted-foreground">{approval.details}</p>}
      {profile && <CreatorDetail creator={profile} />}
      <div className="mt-auto">
        <Answer
          yes="Approve"
          no="Not this one"
          prompt="Why not? BCN uses this to suggest someone better."
          busy={busy}
          onYes={() => run(() => respondToApproval(approval.id, 'approved', ''))}
          onNo={(reason) => run(() => respondToApproval(approval.id, 'changes_requested', reason))}
        />
      </div>
    </li>
  );
}

/** One brief's creators, side by side. */
function Sheet({ approvals, profiles }: { approvals: BrandApprovalView[]; profiles: Record<string, BrandCreatorProfile> }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const all = () =>
    start(async () => {
      for (const a of approvals) {
        const r = await respondToApproval(a.id, 'approved', '');
        if (!r.ok) {
          toast.error('Not all were approved', r.message);
          router.refresh();
          return;
        }
      }
      toast.success('Approved', `${approvals.length} creators approved.`);
      router.refresh();
    });
  return (
    <section aria-label={`Creators for ${approvals[0].briefTitle}`} className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">
          Creators for {approvals[0].briefTitle} <span className="font-normal text-muted-foreground">({approvals.length} waiting)</span>
        </h2>
        {approvals.length > 1 && (
          <Button size="sm" variant="outline" disabled={busy} onClick={all}>
            {busy ? 'Approving' : `Approve all ${approvals.length}`}
          </Button>
        )}
      </div>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {approvals.map((a) => (
          <CreatorCard key={a.id} approval={a} profile={profiles[a.creatorId]} />
        ))}
      </ul>
    </section>
  );
}

function ScriptCard({ script }: { script: BrandScriptView }) {
  const [busy, run] = useRun();
  return (
    <li className="grid gap-3 rounded-lg border bg-card p-4">
      <div>
        <h3 className="text-base font-semibold">
          Script for {script.creatorName}
          {script.slot > 1 ? `, ${pieceNumbered(script.slot)}` : ''}
        </h3>
        <p className="text-sm text-muted-foreground">{script.briefTitle}</p>
      </div>
      <DocPreview content={script.content} defaultOpen hint="If it asks you to sign in, tell BCN and they will open the access." />
      <Answer
        yes="Approve the script"
        no="Ask for changes"
        prompt="What should change?"
        busy={busy}
        onYes={() => run(() => answerScript(script.id, true, ''))}
        onNo={(reason) => run(() => answerScript(script.id, false, reason))}
      />
    </li>
  );
}

/**
 * Everything waiting on the brand, in one place: creators to approve (one
 * sheet per brief) and scripts to read. Videos are not here: the brand watches
 * and comments on them, BCN approves them.
 */
export default function BrandApprovals({ approvals: all, scripts, profiles }: { approvals: BrandApprovalView[]; scripts: BrandScriptView[]; profiles: Record<string, BrandCreatorProfile> }) {
  const [open, setOpen] = useState(false);
  const creators = all.filter((a) => a.stageLabel === 'Creator');
  const pending = creators.filter((a) => a.status === 'pending');
  const bySheet = [...new Set(pending.map((a) => a.briefId))].map((id) => pending.filter((a) => a.briefId === id));
  const waitingScripts = scripts.filter((s) => s.status === 'pending');
  const answered = [
    ...creators.filter((a) => a.status !== 'pending').map((a) => ({ key: a.id, what: a.creatorName, where: a.briefTitle, ok: a.status === 'approved', note: a.brandNote, at: a.respondedAt })),
    ...scripts.filter((s) => s.status !== 'pending').map((s) => ({ key: s.id, what: `Script for ${s.creatorName}`, where: s.briefTitle, ok: s.status === 'approved', note: s.note, at: s.decidedAt })),
  ].sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''));

  return (
    <div className="grid gap-8">
      {pending.length === 0 && waitingScripts.length === 0 && (
        <div className="rounded-lg border bg-card px-4 py-10 text-center">
          <p className="text-sm font-medium">Nothing needs your approval.</p>
        </div>
      )}
      {bySheet.map((rows) => (
        <Sheet key={rows[0].briefId} approvals={rows} profiles={profiles} />
      ))}
      {waitingScripts.length > 0 && (
        <section aria-label="Scripts" className="grid gap-3">
          <h2 className="text-sm font-semibold">Scripts to read</h2>
          <ul className="grid gap-3">
            {waitingScripts.map((s) => (
              <ScriptCard key={s.id} script={s} />
            ))}
          </ul>
        </section>
      )}
      {answered.length > 0 && (
        <Collapsible open={open} onOpenChange={setOpen}>
          <CollapsibleTrigger className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            Already answered <span className="text-xs font-normal">{answered.length}</span>
            <ChevronDownIcon className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="overflow-hidden rounded-lg border bg-card">
              {answered.map((a) => (
                <li key={a.key} className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 text-sm last:border-b-0">
                  <span className="min-w-0">
                    <span className="font-medium">{a.what}</span> <span className="text-muted-foreground">· {a.where}</span>
                    {a.note && <span className="block text-muted-foreground">“{a.note}”</span>}
                  </span>
                  <span className={cn('text-[13px]', a.ok ? 'text-muted-foreground' : 'text-[var(--danger)]')}>
                    {a.ok ? 'Approved' : 'Not approved'}
                    {a.at ? ` ${formatDate(a.at)}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}
