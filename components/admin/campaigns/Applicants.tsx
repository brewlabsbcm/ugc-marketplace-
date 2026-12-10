'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { askBrandToApprove, declineApplication } from '@/app/actions/campaign';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/utils';
import { formatFollowers, samplePreview } from '@/lib/sampleLinks';
import { safeHref } from '@/lib/safeUrl';
import type { BriefView } from '@/lib/data/campaigns';
import { CreatorName, OfferOnePanel } from './OfferOne';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
type Applicant = BriefView['applicants'][number];

function Samples({ urls }: { urls: string[] }) {
  if (!urls.length) return <p className="text-sm text-muted-foreground">No sample work added.</p>;
  const first = samplePreview(urls[0]);
  return (
    <div className="grid gap-1.5">
      {first.kind === 'video' && <video className="aspect-video w-full rounded-md bg-muted" src={first.src} controls playsInline preload="metadata" />}
      {first.kind === 'embed' && <iframe className="aspect-video w-full rounded-md border" src={first.src} title="Sample work" loading="lazy" allow="encrypted-media; picture-in-picture" />}
      <div className="flex flex-wrap gap-x-3 text-sm">
        {urls.map((url, i) => (
          <a key={url} className="underline underline-offset-4" href={safeHref(url)} target="_blank" rel="noopener noreferrer">
            Work {i + 1}
          </a>
        ))}
      </div>
    </div>
  );
}

/**
 * Everyone waiting on an answer, side by side: their work, followers and what
 * they ask. BCN picks. Any number can apply; accepting or offering needs a
 * free slot. When the brand approves creators on this brief, the picks go to
 * the brand first.
 */
export default function Applicants({ view, canAct }: { view: BriefView; canAct: boolean }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [answering, setAnswering] = useState<Applicant | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const full = view.slots.free === 0;
  const brandFirst = Boolean(view.plan?.approve_creators);
  const priceOf = (a: Applicant) => a.suggestedFee ?? view.budget;
  const reviewOf = (a: Applicant) => view.reviews.find((r) => r.creator.id === a.creator.id);

  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await toast.action(fn);
      if (r?.ok) {
        setPicked([]);
        router.refresh();
      }
    });

  if (!view.applicants.length) return <p className="rounded-lg border bg-card px-4 py-8 text-center text-sm">No applicants{view.brief.open_for_applications ? ' yet' : '. The brief is closed to applications'}.</p>;

  return (
    <div className="grid gap-4">
      {canAct && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {view.slots.free === null ? '' : `${view.slots.free} slot${view.slots.free === 1 ? '' : 's'} free. `}
            {brandFirst ? 'The brand approves creators: tick the ones to send.' : 'Tick applicants to ask the brand first, or answer them one by one.'}
          </p>
          {picked.length > 0 && (
            <Button size="sm" disabled={busy} onClick={() => run(() => askBrandToApprove({ briefId: view.brief.id, creatorIds: picked }))}>
              Send {picked.length} to the brand
            </Button>
          )}
        </div>
      )}
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {view.applicants.map((a) => {
          const price = priceOf(a);
          const review = reviewOf(a);
          const above = view.maximum != null && price != null && price > view.maximum;
          const mayOffer = !brandFirst || review?.status === 'approved';
          return (
            <li key={a.applicationId} className="flex flex-col gap-3 rounded-lg border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <CreatorName creator={a.creator} message={[a.feeReason, a.message].filter(Boolean).join(' · ') || null} />
                {canAct && !review && (
                  <Checkbox
                    aria-label={`Send ${a.creator.name} to the brand`}
                    checked={picked.includes(a.creator.id)}
                    onCheckedChange={(v) => setPicked((p) => (v === true ? [...p, a.creator.id] : p.filter((x) => x !== a.creator.id)))}
                  />
                )}
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                <div>
                  <dt className="text-muted-foreground">Followers</dt>
                  <dd className="font-medium">{a.creator.followers != null ? formatFollowers(a.creator.followers) : 'Not given'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{a.suggestedFee != null ? 'Asks' : 'At the budget'}</dt>
                  <dd className={above ? 'font-semibold text-[var(--danger)]' : 'font-medium'}>{price != null ? inr(price) : 'No budget set'}</dd>
                </div>
              </dl>
              {above && <p className="text-sm text-[var(--danger)]">Above your maximum of {inr(view.maximum!)}.</p>}
              {a.categories.length > 0 && <p className="text-sm text-muted-foreground">{a.categories.join(', ')}</p>}
              {a.feeReason && <p className="text-sm">“{a.feeReason}”</p>}
              {a.message && <p className="text-sm text-muted-foreground">“{a.message}”</p>}
              <Samples urls={a.samples} />
              <p className="text-xs text-muted-foreground">Applied {formatDate(a.appliedAt)}</p>
              {review && <p className="text-sm font-medium">{review.status === 'pending' ? 'With the brand' : review.status === 'approved' ? 'The brand approved them' : `The brand said no${review.brandNote ? `: “${review.brandNote}”` : ''}`}</p>}
              {canAct && (
                <div className="mt-auto flex flex-wrap gap-2">
                  {full ? (
                    <Button size="sm" disabled>
                      No slots free
                    </Button>
                  ) : (
                    mayOffer && (
                      <Button size="sm" onClick={() => setAnswering(a)}>
                        {price != null ? `Accept or counter` : 'Send offer'}
                      </Button>
                    )
                  )}
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => declineApplication(a.applicationId))}>
                    Turn down
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {answering && <OfferOnePanel view={view} creator={answering.creator} application={{ id: answering.applicationId, price: priceOf(answering), reason: answering.feeReason }} onClose={() => setAnswering(null)} />}
    </div>
  );
}
