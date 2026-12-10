'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import SidePanel from '@/components/shared/SidePanel';
import OptionTile from '@/components/shared/OptionTile';
import { answerCounter, openBriefToApply, setAgreedFee } from '@/app/actions/campaign';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/utils';
import { parseRupees } from '@/lib/schemas/campaign';
import { briefWork, offerWork, workSum, workText, workTotal } from '@/lib/pieces';
import type { BriefView, DealView } from '@/lib/data/campaigns';
import styles from './campaigns.module.css';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** Opening a brief to apply: the budget creators see, and whether they may suggest their own. */
export function OpenPanel({ view, onClose }: { view: BriefView; onClose: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const lineTotal = view.money ? view.money.videos * view.money.content_fee_per_video + view.money.ad_rights_fee + view.money.posting_fee : null;
  const [budget, setBudget] = useState(lineTotal ? String(lineTotal) : view.budget ? String(view.budget) : '');
  const [negotiable, setNegotiable] = useState(view.negotiable);
  const wasOpen = view.brief.open_for_applications;
  const save = () =>
    startTransition(async () => {
      const result = await toast.action(() => openBriefToApply({ briefId: view.brief.id, budget, negotiable }));
      if (result?.ok) {
        onClose();
        router.refresh();
      }
    });
  return (
    <SidePanel
      open
      onClose={onClose}
      backLabel={`Back to ${view.brief.title}`}
      title={
        <>
          <div className={styles.briefTitle}>{wasOpen ? 'Change budget' : 'Open to apply'}</div>
          <span className={styles.meta}>{view.brief.title}</span>
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={isPending || !parseRupees(budget)}>
            {isPending ? 'Saving' : wasOpen ? 'Save' : 'Open to apply'}
          </Button>
        </>
      }
    >
      {lineTotal ? (
        <p className={styles.meta}>
          Creators see <strong>{inr(lineTotal)}</strong>, from Money and dates, for {workText(briefWork(view.brief))}.
        </p>
      ) : (
        <>
          <label>
            <span className={styles.label}>Budget per creator (₹)</span>
            <input className={styles.input} inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="e.g. 8,000" autoFocus />
          </label>
          <p className={styles.meta}>{budget.trim() && !parseRupees(budget) ? 'The budget must be a number, like 8,000.' : `For ${workText(briefWork(view.brief))}.`}</p>
        </>
      )}
      <div className={styles.modeRow} role="radiogroup" aria-label="Can creators suggest their own price">
        <OptionTile option={{ value: 'negotiable', label: 'Open to their price' }} selected={negotiable} multiple={false} onToggle={() => setNegotiable(true)} />
        <OptionTile option={{ value: 'fixed', label: 'Fixed' }} selected={!negotiable} multiple={false} onToggle={() => setNegotiable(false)} />
      </div>
    </SidePanel>
  );
}

/** An agreed deal with no fee on it (from before offers existed): record what was agreed. */
export function SetFeePanel({ view, deal, onClose }: { view: BriefView; deal: DealView; onClose: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [fee, setFee] = useState('');
  const [staticFee, setStaticFee] = useState('');
  const work = { ...deal.work, feePerVideo: parseRupees(fee) ?? 0, feePerStatic: parseRupees(staticFee) ?? 0 };
  const ready = (!work.videos || work.feePerVideo > 0) && (!work.statics || work.feePerStatic > 0);
  const save = () =>
    startTransition(async () => {
      const result = await toast.action(() => setAgreedFee({ briefId: view.brief.id, creatorId: deal.creator.id, ...(work.videos ? { feePerVideo: fee } : {}), ...(work.statics ? { feePerStatic: staticFee } : {}) }));
      if (result?.ok) {
        onClose();
        router.refresh();
      }
    });
  return (
    <SidePanel
      open
      onClose={onClose}
      backLabel={`Back to ${view.brief.title}`}
      title={
        <>
          <div className={styles.briefTitle}>Fee for {deal.creator.name}</div>
          <span className={styles.meta}>
            {workText(deal.work)}. Their invoice is made from this.
          </span>
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={isPending || !ready}>
            {isPending ? 'Saving' : 'Save fee'}
          </Button>
        </>
      }
    >
      {work.videos > 0 && (
        <label>
          <span className={styles.label}>Fee per video (₹)</span>
          <input className={styles.input} inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="e.g. 8,000" autoFocus />
        </label>
      )}
      {work.statics > 0 && (
        <label>
          <span className={styles.label}>Fee per static (₹)</span>
          <input className={styles.input} inputMode="numeric" value={staticFee} onChange={(e) => setStaticFee(e.target.value)} placeholder="e.g. 2,000" />
        </label>
      )}
      {ready && <p className={styles.money}>{inr(workTotal(work))} in all</p>}
    </SidePanel>
  );
}

/** A creator asked for a different fee: accept, counter (optionally final), keep the first offer as final, or withdraw. */
export function AnswerPanel({ view, deal, onClose }: { view: BriefView; deal: DealView; onClose: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const lastBcn = [...deal.history].reverse().find((o) => o.from_party === 'bcn');
  const ask = deal.state === 'countered' ? deal.open : null;
  const [kind, setKind] = useState<'accept' | 'counter' | 'keep' | 'withdraw'>(ask ? 'counter' : 'withdraw');
  const middle = (a: number, b: number) => (a && b ? String(Math.round((a + b) / 2 / 500) * 500 || Math.round((a + b) / 2)) : '');
  const asked = ask ? offerWork(ask) : null;
  const ours = lastBcn ? offerWork(lastBcn) : null;
  const [fee, setFee] = useState(asked && ours ? middle(asked.feePerVideo, ours.feePerVideo) : '');
  const [staticFee, setStaticFee] = useState(asked && ours ? middle(asked.feePerStatic, ours.feePerStatic) : '');
  const counter = { ...(asked ?? deal.work), feePerVideo: parseRupees(fee) ?? 0, feePerStatic: parseRupees(staticFee) ?? 0 };
  const counterReady = (!counter.videos || counter.feePerVideo > 0) && (!counter.statics || counter.feePerStatic > 0);
  const [note, setNote] = useState('');
  const [final, setFinal] = useState(true);
  const others = view.deals.filter((d) => d.state === 'accepted' && d.creator.id !== deal.creator.id);
  const askAbove = ask && view.maximum != null && workTotal(offerWork(ask)) > view.maximum;
  const counterAbove = kind === 'counter' && counterReady && view.maximum != null && workTotal(counter) > view.maximum;

  const send = () =>
    startTransition(async () => {
      const input = kind === 'counter' ? { kind, ...(counter.videos ? { feePerVideo: fee } : {}), ...(counter.statics ? { feePerStatic: staticFee } : {}), note, final } : kind === 'accept' ? { kind, acceptAboveMaximum: Boolean(askAbove) } : { kind };
      const result = await toast.action(() => answerCounter(view.brief.id, deal.creator.id, input as Parameters<typeof answerCounter>[2]));
      if (result?.ok) {
        onClose();
        router.refresh();
      }
    });

  return (
    <SidePanel
      open
      onClose={onClose}
      backLabel={`Back to ${view.brief.title}`}
      aside={deal.deal.offer_expires_at ? `Until ${formatDate(deal.deal.offer_expires_at)}` : undefined}
      title={
        <>
          <div className={styles.briefTitle}>{deal.creator.name}</div>
          <span className={styles.meta}>
            {deal.creator.instagram ? `@${deal.creator.instagram} · ` : ''}
            {view.brief.title} · {workText(deal.work)}
          </span>
        </>
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Not now
          </Button>
          <Button onClick={send} disabled={isPending || (kind === 'counter' && !counterReady)}>
            {isPending ? 'Sending' : 'Send answer'}
          </Button>
        </>
      }
    >
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Offers</div>
        <div className={styles.thread}>
          {deal.history.map((o) => (

            <div key={o.id} className={o.from_party === 'bcn' ? styles.offer : `${styles.offer} ${styles.offerThem}`}>
              <div className={styles.offerTop}>
                <span>{o.from_party === 'bcn' ? (o.is_final ? 'BCN, final offer' : 'BCN offered') : `${deal.creator.name.split(' ')[0]} asked for`}</span>
                <span>{formatDate(o.created_at)}</span>
              </div>
              <div className={styles.offerAmount}>
                {inr(workTotal(offerWork(o)))} <small>{workSum(offerWork(o))}</small>
              </div>
              {o.reason && <div className={styles.offerNote}>“{o.reason}”</div>}
            </div>
          ))}
        </div>
      </div>
      <div className={styles.section}>
        <div className={styles.sectionTitle}>On this brief</div>
        <dl className={styles.kv}>
          {view.budget != null && (
            <>
              <dt>Budget per creator</dt>
              <dd>{inr(view.budget)}</dd>
            </>
          )}
          <dt>Others on this brief</dt>
          <dd>{others.length ? others.map((o) => `${inr(o.total)} for ${workText(o.work)}`).join(', ') : 'No one yet'}</dd>
          <dt>Agreed so far</dt>
          <dd>{inr(view.committed)}</dd>
        </dl>
      </div>
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Your answer</div>
        <div className={styles.choices}>
          {ask && (
            <label className={styles.choice}>
              <input type="radio" name="answer" checked={kind === 'accept'} onChange={() => setKind('accept')} />
              <div>
                <b>Accept {inr(workTotal(offerWork(ask)))}</b>
                <span>{askAbove ? `Above your maximum of ${inr(view.maximum ?? 0)}. ` : ''}{workSum(offerWork(ask))}</span>
              </div>
            </label>
          )}
          {ask && (
            <div className={kind === 'counter' ? `${styles.choiceBox} ${styles.choiceBoxOn}` : styles.choiceBox}>
              <label className={styles.choiceLabel}>
                <input type="radio" name="answer" checked={kind === 'counter'} onChange={() => setKind('counter')} />
                <div>
                  <b>Counter-offer</b>
                </div>
              </label>
              {kind === 'counter' && (
                <div className={styles.choiceMore}>
                  <div className={styles.fieldRow}>
                    {counter.videos > 0 && (
                      <label>
                        <span className={styles.label}>Fee per video (₹)</span>
                        <input className={`${styles.input} ${styles.full}`} inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} />
                      </label>
                    )}
                    {counter.statics > 0 && (
                      <label>
                        <span className={styles.label}>Fee per static (₹)</span>
                        <input className={`${styles.input} ${styles.full}`} inputMode="numeric" value={staticFee} onChange={(e) => setStaticFee(e.target.value)} />
                      </label>
                    )}
                  </div>
                  <p className={styles.money}>{counterReady ? `${inr(workTotal(counter))} in all` : 'Set the fee'}</p>
                  {counterAbove && <p className={styles.meta}>This is above your maximum of {inr(view.maximum ?? 0)}. A counter cannot go above it.</p>}
                  <label>
                    <span className={styles.label}>Note (optional)</span>
                    <textarea className={styles.textarea} value={note} onChange={(e) => setNote(e.target.value)} />
                  </label>
                  <label className={styles.inlineCheck}>
                    <input type="checkbox" checked={final} onChange={(e) => setFinal(e.target.checked)} /> Final offer
                  </label>
                </div>
              )}
            </div>
          )}
          {ask && lastBcn && (
            <label className={styles.choice}>
              <input type="radio" name="answer" checked={kind === 'keep'} onChange={() => setKind('keep')} />
              <div>
                <b>Keep {inr(workTotal(offerWork(lastBcn)))} as final</b>
                <span>They accept or decline.</span>
              </div>
            </label>
          )}
          <label className={styles.choice}>
            <input type="radio" name="answer" checked={kind === 'withdraw'} onChange={() => setKind('withdraw')} />
            <div>
              <b>Withdraw the offer</b>
              <span>They are emailed.</span>
            </div>
          </label>
        </div>
      </div>
      {!ask && <p className={styles.meta}>Waiting for {deal.creator.name.split(' ')[0]} to answer.</p>}
    </SidePanel>
  );
}
