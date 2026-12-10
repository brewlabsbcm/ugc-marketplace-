'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import DataTable from '@/components/shared/DataTable';
import StatusPill from '@/components/shared/StatusPill';
import { removeFromShortlist } from '@/app/actions/brief';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/utils';
import { offerWork, workSum, workTotal } from '@/lib/pieces';
import type { BriefView, CreatorCard, DealView } from '@/lib/data/campaigns';
import { AnswerPanel, SetFeePanel } from './BriefPanels';
import { CreatorName, OfferOnePanel } from './OfferOne';
import styles from './campaigns.module.css';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

const STATE: Record<string, { tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral'; label: string }> = {
  offered: { tone: 'info', label: 'Offer sent' },
  countered: { tone: 'warning', label: 'Asked for a different fee' },
  accepted: { tone: 'warning', label: 'Agreed, no fee' },
  declined: { tone: 'danger', label: 'Declined' },
  withdrawn: { tone: 'neutral', label: 'Withdrawn' },
  expired: { tone: 'neutral', label: 'Offer expired' },
};


type Row = { id: string; creator: CreatorCard; deal?: DealView; review?: BriefView['reviews'][number] };

/**
 * Everyone on a brief who is not working on it yet: offers out, answers to
 * give, profiles with the brand, and anyone added before offers existed. An
 * agreed creator moves to the sheet below; one with no fee stays here until
 * it is set.
 */
export function BriefOffers({ view, canAct }: { view: BriefView; canAct: boolean }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [answering, setAnswering] = useState<DealView | null>(null);
  const [fixingFee, setFixingFee] = useState<DealView | null>(null);
  const [offering, setOffering] = useState<CreatorCard | null>(null);
  const order = ['countered', 'accepted', 'offered', 'expired', 'declined', 'withdrawn'];
  const rows: Row[] = [
    ...view.deals.filter((d) => !d.dropped && (d.state !== 'accepted' || d.total === 0)).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state)).map((d) => ({ id: d.creator.id, creator: d.creator, deal: d })),
    ...view.reviews.filter((r) => !view.deals.some((d) => d.creator.id === r.creator.id)).map((r) => ({ id: r.creator.id, creator: r.creator, review: r })),
    ...view.shortlisted.filter((c) => !view.reviews.some((r) => r.creator.id === c.id)).map((c) => ({ id: c.id, creator: c })),
  ];
  if (rows.length === 0) return null;

  const remove = (c: CreatorCard) =>
    startTransition(async () => {
      const result = await toast.action(() => removeFromShortlist(view.brief.id, view.brief.brand_id, c.id));
      if (result?.ok) router.refresh();
    });
  const again = (c: CreatorCard) => (
    <Button size="small" variant="secondary" disabled={view.slots.free === 0} onClick={() => setOffering(c)}>
      {view.slots.free === 0 ? 'No slots free' : 'Send offer'}
    </Button>
  );

  return (
    <>
      <h2 className={styles.tableTitle}>Offers</h2>
      <DataTable<Row>
        caption="Offers on this brief"
        rows={rows}
        columns={[
          { header: 'Creator', cell: (r) => <CreatorName creator={r.creator} /> },
          {
            header: 'Offer',
            cell: (r) =>
              r.deal ? (
                r.deal.total === 0 ? (
                  <span className={styles.meta}>No fee set</span>
                ) : (
                  <>
                    <span className={styles.money}>{inr(r.deal.total)}</span>
                    <span className={styles.meta}>{workSum(r.deal.work)}</span>
                    {r.deal.state === 'countered' && r.deal.open && <span className={styles.meta}>Asks {inr(workTotal(offerWork(r.deal.open)))}</span>}
                  </>
                )
              ) : (
                <span className={styles.meta}>No offer yet</span>
              ),
          },
          {
            header: 'Where it is',
            cell: (r) => {
              if (r.deal)
                return (
                  <>
                    <StatusPill status={r.deal.state} tone={STATE[r.deal.state].tone} label={STATE[r.deal.state].label} />
                    {(r.deal.state === 'offered' || r.deal.state === 'countered') && r.deal.deal.offer_expires_at && <span className={styles.meta}>until {formatDate(r.deal.deal.offer_expires_at)}</span>}
                  </>
                );
              if (r.review)
                return (
                  <>
                    <StatusPill
                      status={r.review.status}
                      tone={r.review.status === 'approved' ? 'success' : r.review.status === 'pending' ? 'warning' : 'danger'}
                      label={r.review.status === 'approved' ? 'Brand approved' : r.review.status === 'pending' ? 'With the brand' : 'Brand declined'}
                    />
                    {r.review.brandNote && <span className={styles.meta}>“{r.review.brandNote}”</span>}
                  </>
                );
              return <StatusPill status="shortlisted" label="No offer yet" />;
            },
          },
          {
            header: 'Action',
            cell: (r) => {
              if (r.deal?.state === 'countered')
                return (
                  <Button size="small" onClick={() => setAnswering(r.deal!)}>
                    Respond
                  </Button>
                );
              if (r.deal?.state === 'offered')
                return (
                  <Button size="small" variant="ghost" onClick={() => setAnswering(r.deal!)}>
                    See offer
                  </Button>
                );
              if (r.deal?.state === 'accepted')
                return (
                  <Button size="small" onClick={() => setFixingFee(r.deal!)}>
                    Set fee
                  </Button>
                );
              if (!canAct) return null;
              if (r.deal || r.review?.status === 'approved') return again(r.creator);
              if (r.review) return null;
              return (
                <span className={styles.briefActions}>
                  {again(r.creator)}
                  <Button size="small" variant="ghost" disabled={isPending} onClick={() => remove(r.creator)}>
                    Remove
                  </Button>
                </span>
              );
            },
          },
        ]}
      />
      {answering && <AnswerPanel view={view} deal={answering} onClose={() => setAnswering(null)} />}
      {fixingFee && <SetFeePanel view={view} deal={fixingFee} onClose={() => setFixingFee(null)} />}
      {offering && <OfferOnePanel view={view} creator={offering} onClose={() => setOffering(null)} />}
    </>
  );
}
