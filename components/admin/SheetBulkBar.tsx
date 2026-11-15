'use client';

import { todayIST } from '@/lib/dates';
import { useState, useTransition } from 'react';
import { Download } from 'lucide-react';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { adminSetDecision, shareScriptToMany } from '@/app/actions/brief';
import { markCreatorCompleted, markPaymentComplete, sendMou, setVideoDueDate, updateShipping } from '@/app/actions/journey';
import type { SheetRow } from './CampaignSheet';
import styles from './admin.module.css';
import { toast } from '@/lib/toast';

type Step = 'confirm' | 'script' | 'agreement' | 'shipped' | 'delivered' | 'due' | 'complete' | 'paid';

const STEPS: { key: Step; label: string; emails: boolean }[] = [
  { key: 'confirm', label: 'Confirm creators', emails: false },
  { key: 'script', label: 'Share one script', emails: true },
  { key: 'agreement', label: 'Send the agreement link', emails: true },
  { key: 'shipped', label: 'Mark product shipped', emails: true },
  { key: 'delivered', label: 'Mark product delivered', emails: false },
  { key: 'due', label: 'Set the video due date', emails: false },
  { key: 'complete', label: 'Mark done', emails: true },
  { key: 'paid', label: 'Mark paid', emails: true },
];

/**
 * The same step for every selected row of the sheet: one script link for
 * all of them, the agreement link, shipped or delivered, a due date, done,
 * paid. One confirmation names everyone it reaches; each creator is still
 * emailed on their own, exactly as when the step is done on their row.
 */
export default function SheetBulkBar({
  briefId,
  brandId,
  chosen,
  onClear,
  onExport,
  onDone,
}: {
  briefId: string;
  brandId: string;
  chosen: SheetRow[];
  onClear: () => void;
  onExport: () => void;
  onDone: (result: { ok: boolean; message: string }) => void;
}) {
  const [step, setStep] = useState<Step>('script');
  const [link, setLink] = useState('');
  const [date, setDate] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const people = chosen.map((r) => r.entry);
  const names = people.length <= 4 ? people.map((e) => e.fullName).join(', ') : `${people.slice(0, 3).map((e) => e.fullName).join(', ')} and ${people.length - 3} more`;
  const needsLink = step === 'script' || step === 'agreement';
  const ready = (!needsLink || link.trim()) && (step !== 'due' || date);
  const info = STEPS.find((s) => s.key === step)!;

  const run = () =>
    startTransition(async () => {
      if (step === 'script') {
        const result = await toast.action(() => shareScriptToMany(briefId, people.map((e) => e.creatorId), link, brandId));
        if (!result) return;
        onDone(result);
        return;
      }
      let failed = 0;
      for (const e of people) {
        const result =
          step === 'confirm'
            ? await adminSetDecision(briefId, e.creatorId, 'accepted', brandId)
            : step === 'agreement'
              ? await sendMou(briefId, e.creatorId, brandId, link)
              : step === 'shipped'
                ? await updateShipping(briefId, e.creatorId, brandId, 'shipped', e.journey.shippingTracking ?? '')
                : step === 'delivered'
                  ? await updateShipping(briefId, e.creatorId, brandId, 'delivered', e.journey.shippingTracking ?? '')
                  : step === 'due'
                    ? await setVideoDueDate(briefId, e.creatorId, brandId, date)
                    : step === 'complete'
                      ? await markCreatorCompleted(briefId, e.creatorId, brandId)
                      : await markPaymentComplete(briefId, e.creatorId, brandId);
        if (!result.ok) failed++;
      }
      onDone(
        failed
          ? { ok: false, message: `Done for ${people.length - failed}, but ${failed} failed. Open those rows to check.` }
          : { ok: true, message: `${info.label}: done for ${people.length} creator${people.length === 1 ? '' : 's'}.` }
      );
    });

  const ask = () => {
    const what: Record<Step, string> = {
      confirm: `Confirm ${names} for this campaign.`,
      script: `Share this script link with ${names}.`,
      agreement: `Send this agreement link to ${names}.`,
      shipped: `Mark ${names} as shipped.`,
      delivered: `Mark ${names} as delivered. Each video due date is set from today plus that creator's turnaround.`,
      due: `Set the video due date to ${date} for ${names}.`,
      complete: `Mark ${names} as done. Their videos should be approved.`,
      paid: `Mark ${names} as paid. Only once the money has actually been sent.`,
    };
    confirm(
      {
        title: `${info.label} for ${people.length} creator${people.length === 1 ? '' : 's'}?`,
        message: `${what[step]} ${info.emails ? 'Each is emailed on their own.' : 'Nobody is emailed.'}`,
        confirmLabel: info.emails ? `Do it and email ${people.length === 1 ? 'them' : `all ${people.length}`}` : 'Do it',
      },
      run
    );
  };

  return (
    <div className={styles.selectionBar}>
      {confirmDialog}
      <span>
        <strong>{people.length} selected</strong>{' '}
        <button type="button" className={styles.socialLink} onClick={onClear}>
          clear
        </button>
      </span>
      <span className={`${styles.bulkForm} u-m-0`}>
        <select className={styles.filterSelect} value={step} onChange={(e) => setStep(e.target.value as Step)} aria-label="Step for the selected creators">
          {STEPS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        {needsLink && (
          <input
            className={styles.filterSelect}
            placeholder={step === 'script' ? 'Script link (Google Doc, Drive)' : 'Agreement link'}
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
        )}
        {step === 'due' && (
          <input className={styles.filterSelect} type="date" min={todayIST()} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Due date" />
        )}
        <Button variant="primary" size="small" disabled={isPending || !ready} onClick={ask}>
          {isPending ? 'Working' : 'Apply'}
        </Button>
        <Button variant="ghost" size="small" onClick={onExport}>
          <Download size={14} aria-hidden="true" /> Download these
        </Button>
      </span>
    </div>
  );
}
