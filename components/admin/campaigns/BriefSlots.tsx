'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import { closeBriefToApply } from '@/app/actions/campaign';
import { toast } from '@/lib/toast';
import { slotsText } from '@/lib/slots';
import type { BriefView } from '@/lib/data/campaigns';
import SlotBar from './SlotBar';
import { OpenPanel } from './BriefPanels';
import { MoneyPanel } from './MoneyPanel';
import styles from './campaigns.module.css';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** A brief's slots, whether it is open to apply, and who runs it. */
export default function BriefSlots({ view, campaignLive, owner, staff }: { view: BriefView; campaignLive: boolean; owner: string | null; staff: { email: string; name: string }[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [opening, setOpening] = useState(false);
  const [moneyOpen, setMoneyOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [alsoDecline, setAlsoDecline] = useState(false);
  const b = view.brief;
  const full = view.slots.needed !== null && view.slots.agreed >= view.slots.needed;

  const close = () =>
    startTransition(async () => {
      const result = await toast.action(() => closeBriefToApply(b.id, alsoDecline));
      setClosing(false);
      if (result?.ok) router.refresh();
    });

  return (
    <section className={styles.slotsCard}>
      <div className={styles.slotsHead}>
        <div>
          <h2 className={styles.briefTitle}>{view.slots.needed ? `${view.slots.agreed} of ${view.slots.needed} agreed` : `${view.slots.agreed} agreed`}</h2>
          <span className={styles.meta}>{[slotsText({ ...view.slots, agreed: 0 }), view.committed ? `${inr(view.committed)} agreed` : null].filter(Boolean).join(' · ')}</span>
        </div>
        {owner && (
          <span className={styles.meta}>Owner {staff.find((p) => p.email === owner)?.name ?? owner}</span>
        )}
      </div>
      <SlotBar view={view} restOpen={b.open_for_applications} />
      <div className={styles.slotsFoot}>
        <span>
          {b.open_for_applications ? `Open to apply at ${view.budget ? inr(view.budget) : 'no budget set'}, ${view.negotiable ? 'negotiable' : 'fixed'}` : full ? 'Closed to applications. All slots are agreed.' : 'Closed to applications'}
        </span>
        {campaignLive && (
          <span className={styles.briefActions}>
            <Button variant="ghost" size="small" onClick={() => setMoneyOpen(true)}>
              {view.money ? 'Money and dates' : 'Set money and dates'}
            </Button>
            {b.open_for_applications ? (
              <>
                <Button variant="ghost" size="small" onClick={() => setOpening(true)}>
                  Change budget
                </Button>
                <Button variant="ghost" size="small" onClick={() => setClosing(true)}>
                  Close
                </Button>
              </>
            ) : (
              !full && (
                <Button variant="ghost" size="small" onClick={() => setOpening(true)}>
                  Open to apply
                </Button>
              )
            )}
          </span>
        )}
      </div>

      {opening && <OpenPanel view={view} onClose={() => setOpening(false)} />}
      {moneyOpen && <MoneyPanel view={view} onClose={() => setMoneyOpen(false)} />}
      <ConfirmDialog
        open={closing}
        title="Close applications?"
        message="The brief leaves Find work. Offers already sent are not affected."
        confirmLabel="Close applications"
        danger
        isPending={isPending}
        onConfirm={close}
        onCancel={() => setClosing(false)}
      >
        {view.applicants.length > 0 && (
          <label className={styles.inlineCheck}>
            <input type="checkbox" checked={alsoDecline} onChange={(e) => setAlsoDecline(e.target.checked)} /> Also turn down {view.applicants.length} waiting applicant{view.applicants.length === 1 ? '' : 's'}
          </label>
        )}
      </ConfirmDialog>
    </section>
  );
}
