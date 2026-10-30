'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { shareScriptToMany } from '@/app/actions/brief';
import { sendMou, updateShipping, markCreatorCompleted, setVideoDueDate } from '@/app/actions/journey';
import { deriveJourneyStage, type ShortlistEntry } from '@/lib/journeyStage';
import styles from './admin.module.css';

type Step = 'script' | 'agreement' | 'shipped' | 'due' | 'completed';

const STEPS: { key: Step; label: string; emails: boolean }[] = [
  { key: 'script', label: 'Share one script', emails: true },
  { key: 'agreement', label: 'Send the agreement link', emails: true },
  { key: 'shipped', label: 'Mark product shipped', emails: true },
  { key: 'due', label: 'Set the video due date', emails: false },
  { key: 'completed', label: 'Mark completed', emails: true },
];

/**
 * The same step for several creators on this brief at once — one script
 * for everyone, the agreement link, shipping (each with their own
 * tracking), a due date, completion. One confirmation names everyone it
 * reaches; each creator is still emailed on their own, exactly as if the
 * step were done on their row in the journey below.
 */
export default function BulkSteps({
  briefId,
  brandId,
  accepted,
}: {
  briefId: string;
  brandId: string;
  accepted: ShortlistEntry[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [step, setStep] = useState<Step>('script');
  const [link, setLink] = useState('');
  const [date, setDate] = useState('');
  const [tracking, setTracking] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  if (accepted.length < 2) return null;

  const chosen = accepted.filter((e) => selected.has(e.creatorId));
  const allSelected = chosen.length === accepted.length;
  const names = chosen.map((e) => e.fullName).join(', ');
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const ready =
    chosen.length > 0 &&
    ((step !== 'script' && step !== 'agreement') || link.trim()) &&
    (step !== 'due' || date);

  const run = () => {
    setError('');
    setNotice('');
    startTransition(async () => {
      let failed = 0;
      if (step === 'script') {
        const result = await shareScriptToMany(
          briefId,
          chosen.map((e) => e.creatorId),
          link,
          brandId
        );
        if (!result.ok) setError(result.message);
        else setNotice(result.message);
      } else {
        for (const e of chosen) {
          const result =
            step === 'agreement'
              ? await sendMou(briefId, e.creatorId, brandId, link)
              : step === 'shipped'
                ? await updateShipping(briefId, e.creatorId, brandId, 'shipped', tracking[e.creatorId] ?? '')
                : step === 'due'
                  ? await setVideoDueDate(briefId, e.creatorId, brandId, date)
                  : await markCreatorCompleted(briefId, e.creatorId, brandId);
          if (!result.ok) failed++;
        }
        if (failed) setError(`Done for ${chosen.length - failed}, but ${failed} failed. Check them in the journey below.`);
        else setNotice(`Done for ${chosen.length} creator${chosen.length === 1 ? '' : 's'}.`);
      }
      setSelected(new Set());
      router.refresh();
    });
  };

  const ask = () => {
    const info = STEPS.find((s) => s.key === step)!;
    const what = {
      script: `Share this script link with ${names}.`,
      agreement: `Send this agreement link to ${names}.`,
      shipped: `Mark ${names} as shipped${chosen.some((e) => tracking[e.creatorId]?.trim()) ? ', with the tracking links you added' : ''}.`,
      due: `Set the video due date to ${date} for ${names}.`,
      completed: `Mark ${names} as completed.`,
    }[step];
    confirm(
      {
        title: `${info.label} for ${chosen.length} creator${chosen.length === 1 ? '' : 's'}?`,
        message: `${what} ${info.emails ? 'Each is emailed on their own.' : 'They see it on their campaign; nobody is emailed.'}`,
        confirmLabel: info.emails ? `Do it and email ${chosen.length === 1 ? 'them' : `all ${chosen.length}`}` : 'Do it',
      },
      run
    );
  };

  return (
    <div className={styles.card}>
      <div className={styles.sectionHead}>
        <p className={styles.cardTitle} style={{ marginBottom: 0 }}>
          Bulk steps
        </p>
        <span className={styles.muted}>The same step for several creators, one confirmation.</span>
      </div>

      <label className={styles.pickerRow} style={{ gridTemplateColumns: 'auto 1fr' }}>
        <input
          type="checkbox"
          checked={allSelected}
          onChange={() => setSelected(allSelected ? new Set() : new Set(accepted.map((e) => e.creatorId)))}
        />
        <span className={styles.name}>Select all {accepted.length}</span>
      </label>
      <div className={styles.bulkList}>
        {accepted.map((e) => (
          <label key={e.creatorId} className={styles.pickerRow} style={{ gridTemplateColumns: 'auto 1fr auto' }}>
            <input type="checkbox" checked={selected.has(e.creatorId)} onChange={() => toggle(e.creatorId)} />
            <span>{e.fullName}</span>
            <span className={styles.muted}>{deriveJourneyStage(e, true)}</span>
          </label>
        ))}
      </div>

      <div className={styles.bulkForm}>
        <select className={styles.filterSelect} value={step} onChange={(e) => setStep(e.target.value as Step)} aria-label="Step">
          {STEPS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        {(step === 'script' || step === 'agreement') && (
          <input
            className={styles.filterSelect}
            style={{ flex: 1 }}
            placeholder={step === 'script' ? 'Script link (Google Doc, Notion, Drive)' : 'Agreement link'}
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
        )}
        {step === 'due' && (
          <input className={styles.filterSelect} type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Due date" />
        )}
        <Button variant="primary" size="small" disabled={isPending || !ready} onClick={ask}>
          {isPending ? 'Working' : `Apply to ${chosen.length || 'selected'}`}
        </Button>
      </div>

      {step === 'shipped' && chosen.length > 0 && (
        <div className={styles.bulkList} style={{ marginTop: '0.6rem' }}>
          {chosen.map((e) => (
            <label key={e.creatorId} className={styles.bulkTracking}>
              <span>{e.fullName}</span>
              <input
                className={styles.filterSelect}
                placeholder="Tracking link (optional)"
                value={tracking[e.creatorId] ?? ''}
                onChange={(ev) => setTracking((prev) => ({ ...prev, [e.creatorId]: ev.target.value }))}
              />
            </label>
          ))}
        </div>
      )}

      {error && <p className={styles.queueError}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk}>{notice}</p>}
      {confirmDialog}
    </div>
  );
}
