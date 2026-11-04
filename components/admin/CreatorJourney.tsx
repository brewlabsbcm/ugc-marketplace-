'use client';

import { useEffect, useState, useTransition, type ReactNode } from 'react';
import { Check, BadgeIndianRupee, FileSignature, Package, FileText, Video, CheckCircle2, type LucideIcon } from 'lucide-react';
import Button from '@/components/shared/Button';
import StepTracker, { type Step } from '@/components/shared/StepTracker';
import DeliverableReview from './DeliverableReview';
import ScriptShare from './ScriptShare';
import {
  recordCommercials,
  sendMou,
  receiveMou,
  uploadAgreement,
  acceptSignedAgreement,
  requestNewSignedAgreement,
  finalizeCreator,
  updateShipping,
  markCreatorCompleted,
  markPaymentComplete,
  setVideoDueDate,
} from '@/app/actions/journey';
import { sendBriefApprovalRequest } from '@/app/actions/approvals';
import { useConfirm } from '@/components/shared/useConfirm';
import ChecklistRow from '@/components/shared/ChecklistRow';
import StatusPill from '@/components/shared/StatusPill';
import { deriveChecklist, type ShortlistEntry, type CreatorJourney as Journey } from '@/lib/journeyStage';
import type { BriefApproval, Deliverable, ShippingStatus } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import { agreementHref } from '@/lib/agreementLinks';
import styles from './admin.module.css';
import { safeHref } from '@/lib/safeUrl';

const SEQUENCE = ['Submitted', 'Admin review', 'Approved'];
const SHIPPING_LABEL: Record<ShippingStatus, string> = {
  not_shipped: 'Not shipped',
  shipped: 'Shipped',
  delivered: 'Delivered',
};

/**
 * Maps the deliverable's real status/revision/rejected_by onto step states
 * — the tracker itself has no idea what any of this means, this is the one
 * place that translates the DB's state machine into a visual sequence.
 * "Admin review" shows as current the moment a video is submitted — the
 * in-between "Mark as under review" claim-step this used to distinguish
 * (`admin_review_started_at`) never gated anything beyond its own button
 * text, so it's gone; see DeliverableReview.tsx.
 */
function stepsForDeliverable(d: Deliverable): Step[] {
  if (d.status === 'approved') {
    return SEQUENCE.map((label) => ({ label, state: 'done' as const }));
  }
  if (d.status === 'pending_admin' || d.status === 'pending_brand') {
    return [
      { label: 'Submitted', state: 'done' },
      { label: 'Admin review', state: 'current' },
      { label: 'Approved', state: 'pending' },
    ];
  }
  return [
    { label: 'Submitted', state: 'done' },
    { label: 'Admin review', state: 'done' },
    { label: 'Rejected', state: 'rejected' },
  ];
}

function statusText(d: Deliverable): string {
  switch (d.status) {
    case 'pending_admin':
      return 'Submitted — awaiting review';
    case 'pending_brand':
      return 'Waiting for your review';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Awaiting creator resubmission';
  }
}

/** An icon in front of every stage name — purely a scanning aid, same
 *  pattern Payment's label already used on its own; pulled out once here
 *  instead of repeating the inline style per row. */
function StageLabel({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <>
      <Icon size={14} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: '0.35rem' }} />
      {children}
    </>
  );
}

type RowStatus = 'done' | 'current' | 'pending';

/** ✓ / → / ○ — the same done/current/pending tone tokens the collapsed
 *  overview's ChecklistRow already uses (status-success/warning/ash-dim),
 *  so this detailed view reads as the same visual language, not a second
 *  system next to it. */
function RowIcon({ status }: { status: RowStatus }) {
  if (status === 'done') return <Check size={14} className={styles.journeyRowIconDone} aria-hidden="true" />;
  if (status === 'current')
    return (
      <span className={styles.journeyRowIconCurrent} aria-hidden="true">
        &rarr;
      </span>
    );
  return (
    <span className={styles.journeyRowIconPending} aria-hidden="true">
      &#9675;
    </span>
  );
}

/**
 * One stage, one row. Opens by default only when it's the current stage —
 * every other row starts collapsed to a one-line summary, and re-collapses
 * automatically the moment its own status turns 'done' (handing focus to
 * whichever stage becomes current next). Fully clickable regardless of
 * status, so going back to edit an already-done stage — e.g. updating a
 * tracking link after marking shipped — still works exactly as before;
 * this only changes what's open by default, not what's reachable. Video
 * used to be hard-locked here until a script existed — removed, admin can
 * always open and review it regardless of script state (the creator-side
 * gate on actually submitting one, in DeliverableSection.tsx, is untouched).
 */
function JourneyRow({
  label,
  status,
  summary,
  children,
}: {
  label: ReactNode;
  status: RowStatus;
  summary?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(status === 'current');

  useEffect(() => {
    setOpen(status === 'current');
  }, [status]);

  return (
    <div className={styles.journeyRow}>
      <button type="button" className={styles.journeyRowHead} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <RowIcon status={status} />
        <span className={styles.journeyRowLabel}>{label}</span>
        {!open && <span className={styles.journeyRowSummary}>{summary}</span>}
      </button>

      {open && <div className={styles.journeyRowBody}>{children}</div>}
    </div>
  );
}

interface StageProps {
  briefId: string;
  creatorId: string;
  brandId: string;
  journey: Journey;
}

/**
 * The "Send to brand for approval" affordance — admin shares a link/
 * details for this specific stage, the brand sees it in their own
 * Approvals tab and approves or requests changes with a note. Only wired
 * up on Script and Video now (the two stages a brand actually has real
 * creative feedback to give on) — it used to be offered on every stage
 * (Commercials, MOU, Finalize, Shipping, Completed, Payment too), which
 * was mostly internal bookkeeping with no real brand decision attached;
 * removed from those. Genuinely new (migration 0035), not a revival of
 * the brand deliverable review or shortlist accept/reject removed
 * earlier — both stay gone.
 */
function SendApprovalControl({
  briefId,
  creatorId,
  brandId,
  stageLabel,
  approvals,
}: {
  briefId: string;
  creatorId: string;
  brandId: string;
  stageLabel: string;
  approvals: BriefApproval[];
}) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  // `approvals` is sorted newest-first (see getApprovalsByCreator), so the
  // first match for this stage is the latest request raised for it.
  const latest = approvals.find((a) => a.stage_label === stageLabel);

  const send = () => {
    setError('');
    startTransition(async () => {
      const result = await sendBriefApprovalRequest(briefId, creatorId, brandId, stageLabel, link, details);
      if (!result.ok) setError(result.message);
      else {
        setOpen(false);
        setLink('');
        setDetails('');
      }
    });
  };

  return (
    <div style={{ marginTop: '0.8rem', borderTop: '1px solid var(--bcm-line)', paddingTop: '0.6rem' }}>
      {latest?.status === 'pending' && (
        <StatusPill status="pending" tone="warning" label="Sent to brand — awaiting response" />
      )}
      {latest?.status === 'approved' && (
        <p className={styles.journeyStatusText} style={{ marginTop: 0 }}>
          Brand approved {formatDate(latest.responded_at!)}
        </p>
      )}
      {latest?.status === 'changes_requested' && (
        <p className={styles.journeyFeedback}>
          Brand requested changes{latest.brand_note ? `: "${latest.brand_note}"` : '.'}
        </p>
      )}

      {(!latest || latest.status !== 'pending') &&
        (!open ? (
          <Button variant="secondary" size="small" onClick={() => setOpen(true)}>
            Send to brand for approval
          </Button>
        ) : (
          <>
            <div className={styles.actions}>
              <input
                className={styles.filterSelect}
                style={{ flex: 1 }}
                placeholder="Link for the brand (optional)"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                disabled={isPending}
              />
            </div>
            <div className={styles.actions} style={{ marginTop: '0.5rem' }}>
              <input
                className={styles.filterSelect}
                style={{ flex: 1 }}
                placeholder="Details for the brand (optional)"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                disabled={isPending}
              />
              <Button
                variant="secondary"
                size="small"
                disabled={isPending}
                onClick={() =>
                  confirm(
                    {
                      title: `Send the ${stageLabel.toLowerCase()} to the brand?`,
                      message: 'It appears in the brand\'s Approvals tab for them to approve or ask for changes.',
                      confirmLabel: 'Send to brand',
                    },
                    send
                  )
                }
              >
                {isPending ? 'Sending' : 'Send'}
              </Button>
              <Button variant="secondary" size="small" disabled={isPending} onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </>
        ))}
      {error && <p className={styles.queueError}>{error}</p>}
      {confirmDialog}
    </div>
  );
}

function CommercialsFields({ briefId, creatorId, brandId, journey }: StageProps) {
  const [rate, setRate] = useState(journey.commercialRate ?? '');
  const [notes, setNotes] = useState(journey.commercialNotes ?? '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const save = () => {
    setError('');
    startTransition(async () => {
      const result = await recordCommercials(briefId, creatorId, brandId, rate, notes);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <>
      {journey.commercialsAgreedAt && (
        <p className={styles.journeyStatusText} style={{ marginTop: 0 }}>
          Agreed {formatDate(journey.commercialsAgreedAt)}
        </p>
      )}
      <div className={styles.actions}>
        <input
          className={styles.filterSelect}
          placeholder="Rate, e.g. ₹15,000"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
          disabled={isPending}
        />
        <input
          className={styles.filterSelect}
          style={{ flex: 1 }}
          placeholder="Notes (optional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={isPending}
        />
        <Button
          variant="secondary"
          size="small"
          disabled={isPending}
          onClick={() =>
            confirm(
              {
                title: journey.commercialsAgreedAt ? 'Update the agreed terms?' : 'Record these terms as agreed?',
                message: `Rate ${rate.trim() || 'not set'}${notes.trim() ? `, notes: ${notes.trim()}` : ''}. The creator isn't emailed; these go into their agreement.`,
                confirmLabel: journey.commercialsAgreedAt ? 'Update terms' : 'Record terms',
              },
              save
            )
          }
        >
          {journey.commercialsAgreedAt ? 'Update' : 'Record commercials'}
        </Button>
      </div>
      {error && <p className={styles.queueError}>{error}</p>}
      {confirmDialog}
    </>
  );
}

/**
 * The campaign agreement: upload the PDF (or, for agreements handled
 * elsewhere, paste a link), then check the creator's signed copy and
 * accept it or ask for a new one. Accepting is what unlocks the creator's
 * script. "Mark received" stays for an agreement signed outside the
 * platform.
 */
function MouFields({ briefId, creatorId, brandId, journey }: StageProps) {
  const [file, setFile] = useState<File | null>(null);
  const [link, setLink] = useState(journey.mouLink ?? '');
  const [note, setNote] = useState('');
  const [askingAgain, setAskingAgain] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const run = (action: () => Promise<{ ok: boolean; message: string }>, after?: () => void) => {
    setError('');
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.message);
      else after?.();
    });
  };

  const upload = () => {
    if (!file) return;
    const data = new FormData();
    data.set('briefId', briefId);
    data.set('creatorId', creatorId);
    data.set('brandId', brandId);
    data.set('file', file);
    run(
      () => uploadAgreement(data),
      () => {
        setFile(null);
        setReplacing(false);
      }
    );
  };

  const agreementLink = journey.mouHasFile ? agreementHref(briefId, creatorId, 'agreement') : journey.mouLink;
  const signedLink = journey.hasSignedMou ? agreementHref(briefId, creatorId, 'signed') : null;

  const uploadControls = (
    <div className={styles.mouUpload}>
      <label className={styles.mouFile}>
        <input
          type="file"
          accept="application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          disabled={isPending}
        />
        {file ? file.name : 'Choose the agreement PDF'}
      </label>
      <Button
        variant="primary"
        size="small"
        disabled={isPending || !file}
        onClick={() =>
          confirm(
            {
              title: 'Send this agreement to the creator?',
              message: `${file?.name ?? 'The PDF'} is uploaded and the creator is emailed to download, sign and upload it.`,
              confirmLabel: 'Upload and email them',
            },
            upload
          )
        }
      >
        {isPending ? 'Uploading' : 'Upload and send to creator'}
      </Button>
      {replacing && (
        <Button variant="ghost" size="small" disabled={isPending} onClick={() => setReplacing(false)}>
          Cancel
        </Button>
      )}
    </div>
  );

  return (
    <>
      {!journey.mouSentAt && (
        <>
          {uploadControls}
          <div className={styles.actions}>
            <input
              className={styles.filterSelect}
              style={{ flex: 1 }}
              placeholder="Or paste a link to the agreement"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              disabled={isPending}
            />
            <Button variant="ghost" size="small" disabled={isPending} onClick={() =>
                confirm(
                  {
                    title: 'Mark the agreement as sent?',
                    message: link.trim()
                      ? 'The creator is emailed the agreement link to sign.'
                      : 'The creator is emailed that their agreement is ready to sign. Add the link first if they need it.',
                    confirmLabel: 'Mark sent and email them',
                  },
                  () => run(() => sendMou(briefId, creatorId, brandId, link))
                )
              }>
              Mark sent
            </Button>
          </div>
        </>
      )}

      {journey.mouSentAt && !journey.mouReceivedAt && (
        <div className={styles.mouState}>
          <p className={styles.journeyStatusText} style={{ margin: 0 }}>
            Sent {formatDate(journey.mouSentAt)}
            {agreementLink && (
              <>
                {' · '}
                <a href={safeHref(agreementLink)} target="_blank" rel="noreferrer" className={styles.socialLink}>
                  view agreement
                </a>
              </>
            )}
            {!replacing && (
              <>
                {' · '}
                <button type="button" className={styles.socialLink} onClick={() => setReplacing(true)}>
                  replace it
                </button>
              </>
            )}
          </p>
          {replacing && uploadControls}

          {journey.signedMouUploadedAt && signedLink ? (
            <div className={styles.mouSigned}>
              <p className={styles.journeyStatusText} style={{ margin: 0 }}>
                <strong>Signed copy uploaded {formatDate(journey.signedMouUploadedAt)}.</strong> Check it, then accept it
                to unlock the creator&rsquo;s script.{' '}
                <a href={signedLink} target="_blank" rel="noreferrer" className={styles.socialLink}>
                  Open signed copy
                </a>
              </p>
              {askingAgain ? (
                <div className={styles.actions}>
                  <input
                    className={styles.filterSelect}
                    style={{ flex: 1 }}
                    placeholder="What needs fixing? The creator sees this."
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    disabled={isPending}
                  />
                  <Button
                    variant="danger"
                    size="small"
                    disabled={isPending || !note.trim()}
                    onClick={() =>
                      confirm(
                        {
                          title: 'Ask for a new signed copy?',
                          message: `The creator is emailed your note ("${note.trim()}") and asked to upload the agreement again.`,
                          confirmLabel: 'Send back and email them',
                          danger: true,
                        },
                        () =>
                          run(
                            () => requestNewSignedAgreement(briefId, creatorId, brandId, note),
                            () => {
                              setAskingAgain(false);
                              setNote('');
                            }
                          )
                      )
                    }
                  >
                    Send back
                  </Button>
                  <Button variant="ghost" size="small" disabled={isPending} onClick={() => setAskingAgain(false)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <div className={styles.actions}>
                  <Button
                    variant="primary"
                    size="small"
                    disabled={isPending}
                    onClick={() =>
                      confirm(
                        {
                          title: 'Accept the signed copy?',
                          message: "The agreement is done, and the creator's script unlocks for them once it's shared.",
                          confirmLabel: 'Accept signed copy',
                        },
                        () => run(() => acceptSignedAgreement(briefId, creatorId, brandId))
                      )
                    }
                  >
                    Accept signed copy
                  </Button>
                  <Button variant="ghost" size="small" disabled={isPending} onClick={() => setAskingAgain(true)}>
                    Ask for a new copy
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className={styles.actions}>
              <p className={styles.journeyStatusText} style={{ margin: 0, flex: 1 }}>
                {journey.signedMouFeedback
                  ? `You asked for a new copy: “${journey.signedMouFeedback}”. Waiting for the creator.`
                  : 'Waiting for the creator to upload their signed copy.'}
              </p>
              <Button
                variant="ghost"
                size="small"
                disabled={isPending}
                onClick={() =>
                  confirm(
                    {
                      title: 'Mark the agreement as signed?',
                      message: 'Only for an agreement signed outside the platform. It counts as signed and accepted from now.',
                      confirmLabel: 'Mark received',
                    },
                    () => run(() => receiveMou(briefId, creatorId, brandId))
                  )
                }
              >
                Mark received (signed elsewhere)
              </Button>
            </div>
          )}
        </div>
      )}

      {journey.mouReceivedAt && (
        <p className={styles.journeyStatusText} style={{ marginTop: 0 }}>
          {journey.mouSentAt ? `Sent ${formatDate(journey.mouSentAt)}, signed` : 'Signed'} and accepted{' '}
          {formatDate(journey.mouReceivedAt)}
          {signedLink && (
            <>
              {' · '}
              <a href={signedLink} target="_blank" rel="noreferrer" className={styles.socialLink}>
                signed copy
              </a>
            </>
          )}
        </p>
      )}

      {error && <p className={styles.queueError}>{error}</p>}
      {confirmDialog}
    </>
  );
}

/**
 * Commercials, MOU, and Finalize merged into one stage — three fields that
 * used to be three separate collapsible rows (and three separate
 * "current" slots to walk through one at a time). They're one real-world
 * event (agree the deal, send/sign the paperwork, confirm the creator is
 * locked in), so admin doesn't have to open/close three rows to get
 * through what is, in practice, always done as one sitting. No "send to
 * brand for approval" here on purpose — that control now lives only on
 * Script and Video, the two stages a brand actually has real creative
 * feedback to give on; Commercials/MOU/Finalize are internal bookkeeping
 * admin and the creator settle between themselves, with no real brand
 * decision to raise.
 */
function AgreementFields({ briefId, creatorId, brandId, journey }: StageProps) {
  return (
    <>
      <p className={styles.groupLabel}>Commercials</p>
      <CommercialsFields briefId={briefId} creatorId={creatorId} brandId={brandId} journey={journey} />

      <p
        className={styles.groupLabel}
        style={{ marginTop: '1.2rem', paddingTop: '1rem', borderTop: '1px solid var(--bcm-line)' }}
      >
        MOU
      </p>
      <MouFields briefId={briefId} creatorId={creatorId} brandId={brandId} journey={journey} />

      <p
        className={styles.groupLabel}
        style={{ marginTop: '1.2rem', paddingTop: '1rem', borderTop: '1px solid var(--bcm-line)' }}
      >
        Finalize
      </p>
      <FinalizeFields briefId={briefId} creatorId={creatorId} brandId={brandId} journey={journey} />
    </>
  );
}

function FinalizeFields({ briefId, creatorId, brandId, journey }: StageProps) {
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const finalize = () => {
    setError('');
    startTransition(async () => {
      const result = await finalizeCreator(briefId, creatorId, brandId);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <>
      {journey.finalizedAt ? (
        <p className={styles.journeyStatusText} style={{ marginTop: 0 }}>
          Finalized {formatDate(journey.finalizedAt)}
        </p>
      ) : (
        <Button
          variant="secondary"
          size="small"
          disabled={isPending}
          onClick={() =>
            confirm(
              {
                title: 'Mark this creator as finalized?',
                message: 'They are locked in for this campaign. The creator isn\'t emailed.',
                confirmLabel: 'Mark finalized',
              },
              finalize
            )
          }
        >
          Mark finalized
        </Button>
      )}
      {error && <p className={styles.queueError}>{error}</p>}
      {confirmDialog}
    </>
  );
}

function ShippingFields({
  briefId,
  creatorId,
  brandId,
  journey,
  shippingAddress,
}: StageProps & { shippingAddress: ShortlistEntry['shippingAddress'] }) {
  const [status, setStatus] = useState<ShippingStatus>(journey.shippingStatus);
  const [tracking, setTracking] = useState(journey.shippingTracking ?? '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const save = () => {
    setError('');
    startTransition(async () => {
      const result = await updateShipping(briefId, creatorId, brandId, status, tracking);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <>
      {shippingAddress ? (
        <p className={styles.journeyStatusText} style={{ marginTop: 0 }}>
          Ship to: {shippingAddress.recipient_name}, {shippingAddress.address_line1}
          {shippingAddress.address_line2 ? `, ${shippingAddress.address_line2}` : ''}, {shippingAddress.city},{' '}
          {shippingAddress.state} {shippingAddress.pincode} · {shippingAddress.phone}
        </p>
      ) : (
        <p className={styles.muted} style={{ marginTop: 0 }}>
          Creator hasn&rsquo;t added a shipping address yet.
        </p>
      )}
      <div className={styles.actions}>
        <select
          className={styles.filterSelect}
          value={status}
          onChange={(e) => setStatus(e.target.value as ShippingStatus)}
          disabled={isPending}
        >
          {Object.entries(SHIPPING_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          className={styles.filterSelect}
          style={{ flex: 1 }}
          placeholder="Tracking link (optional)"
          value={tracking}
          onChange={(e) => setTracking(e.target.value)}
          disabled={isPending}
        />
        <Button
          variant="secondary"
          size="small"
          disabled={isPending}
          onClick={() =>
            confirm(
              {
                title: `Set shipping to "${SHIPPING_LABEL[status]}"?`,
                message:
                  status === 'shipped'
                    ? `The creator is emailed that their product is on its way${tracking.trim() ? ', with the tracking link' : ''}.`
                    : 'The creator sees the new shipping status on their campaign. They are not emailed.',
                confirmLabel: status === 'shipped' ? 'Update and email them' : 'Update shipping',
              },
              save
            )
          }
        >
          Update
        </Button>
      </div>
      {journey.shippedAt && (
        <p className={styles.journeyStatusText}>
          Shipped {formatDate(journey.shippedAt)}
          {journey.deliveredAt && <>, delivered {formatDate(journey.deliveredAt)}</>}
        </p>
      )}
      {error && <p className={styles.queueError}>{error}</p>}
      {confirmDialog}
    </>
  );
}

/** When the video is due. Creators see it on their campaign, and a video
 *  not in by then comes up in the Inbox to chase. */
function VideoDueDate({ briefId, creatorId, brandId, journey }: StageProps) {
  const [date, setDate] = useState(journey.videoDueDate ?? '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  const overdue = Boolean(journey.videoDueDate && journey.videoDueDate < new Date().toISOString().slice(0, 10));

  const save = () => {
    setError('');
    startTransition(async () => {
      const result = await setVideoDueDate(briefId, creatorId, brandId, date);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <>
      <div className={styles.actions} style={{ marginBottom: '0.6rem' }}>
        <span className={overdue ? styles.overdueBadge : styles.muted}>
          {journey.videoDueDate ? `Due ${formatDate(journey.videoDueDate)}${overdue ? ' · overdue' : ''}` : 'No due date'}
        </span>
        <input
          type="date"
          className={styles.filterSelect}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          disabled={isPending}
          aria-label="Video due date"
        />
        <Button
          variant="ghost"
          size="small"
          disabled={isPending || date === (journey.videoDueDate ?? '')}
          onClick={() =>
            confirm(
              {
                title: date ? `Set the video due date to ${date}?` : 'Clear the video due date?',
                message: 'The creator sees it on their campaign. They are not emailed.',
                confirmLabel: date ? 'Set due date' : 'Clear it',
              },
              save
            )
          }
        >
          {isPending ? 'Saving' : 'Set due date'}
        </Button>
      </div>
      {error && <p className={styles.queueError}>{error}</p>}
      {confirmDialog}
    </>
  );
}

function VideoFields({
  deliverable,
  brandId,
  briefId,
  creatorId,
  journey,
}: {
  deliverable: Deliverable | null;
  brandId: string;
  briefId: string;
  creatorId: string;
  journey: ShortlistEntry['journey'];
}) {
  const due = <VideoDueDate briefId={briefId} creatorId={creatorId} brandId={brandId} journey={journey} />;
  if (!deliverable) {
    return (
      <>
        {due}
        <p className={styles.muted}>Not submitted — awaiting creator.</p>
      </>
    );
  }

  return (
    <>
      {deliverable.status !== 'approved' && due}
      <StepTracker steps={stepsForDeliverable(deliverable)} />
      <p className={styles.journeyStatusText}>{statusText(deliverable)}</p>
      {deliverable.status === 'rejected' && deliverable.feedback && (
        <p className={styles.journeyFeedback}>&ldquo;{deliverable.feedback}&rdquo;</p>
      )}
      <DeliverableReview deliverable={deliverable} brandId={brandId} briefId={briefId} />
    </>
  );
}

function CompleteFields({ briefId, creatorId, brandId, journey }: StageProps) {
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const complete = () => {
    setError('');
    startTransition(async () => {
      const result = await markCreatorCompleted(briefId, creatorId, brandId);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <>
      {journey.completedAt ? (
        <p className={styles.journeyStatusText} style={{ marginTop: 0 }}>
          Completed {formatDate(journey.completedAt)}
        </p>
      ) : (
        <Button
          variant="secondary"
          size="small"
          disabled={isPending}
          onClick={() =>
            confirm(
              {
                title: 'Mark this creator as completed?',
                message: "The creator is emailed that the campaign is complete and that payment follows within 15 days of their invoice.",
                confirmLabel: 'Mark completed and email them',
              },
              complete
            )
          }
        >
          Mark creator completed
        </Button>
      )}
      {error && <p className={styles.queueError}>{error}</p>}
      {confirmDialog}
    </>
  );
}

function PaymentFields({ briefId, creatorId, brandId, journey }: StageProps) {
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const markPaid = () => {
    setError('');
    startTransition(async () => {
      const result = await markPaymentComplete(briefId, creatorId, brandId);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <>
      {journey.paymentCompletedAt ? (
        <p className={styles.journeyStatusText} style={{ marginTop: 0 }}>
          Paid {formatDate(journey.paymentCompletedAt)}
        </p>
      ) : (
        <Button
          variant="secondary"
          size="small"
          disabled={isPending}
          onClick={() =>
            confirm(
              {
                title: 'Mark payment as done?',
                message: 'Only once the money has actually been sent. The creator is emailed that they have been paid.',
                confirmLabel: 'Mark paid and email them',
              },
              markPaid
            )
          }
        >
          Mark payment done
        </Button>
      )}
      {error && <p className={styles.queueError}>{error}</p>}
      {confirmDialog}
    </>
  );
}

/**
 * A vertical checklist for one accepted creator: agreement (commercials +
 * MOU + finalize, merged into one row) -> shipping -> script -> video ->
 * completed -> payment, each as a single JourneyRow. Only the row admin
 * actually needs to act on next is open by default; every other row is
 * collapsed to its one-line summary.
 * `firstIncomplete` finds that row the same way deriveChecklist already
 * does for the overview above it — first not-done, not-locked stage in
 * order — nothing here changes what any action does, only what's open when
 * this first renders.
 */
function CreatorJourneyDetail({
  briefId,
  creatorId,
  brandId,
  journey,
  deliverables,
  shippingAddress,
  approvals,
}: StageProps & {
  deliverables: ShortlistEntry['deliverables'];
  shippingAddress: ShortlistEntry['shippingAddress'];
  approvals: ShortlistEntry['approvals'];
}) {
  const scriptShared = Boolean(deliverables.script);
  const videoApproved = deliverables.video?.status === 'approved';

  const stageDone = {
    agreement: Boolean(journey.commercialsAgreedAt) && Boolean(journey.mouReceivedAt) && Boolean(journey.finalizedAt),
    shipping: journey.shippingStatus !== 'not_shipped',
    script: scriptShared,
    video: videoApproved,
    complete: Boolean(journey.completedAt),
    payment: Boolean(journey.paymentCompletedAt),
  };

  // Payment is deliberately not part of this sequence — it runs on its own
  // 15-day cycle and isn't gated behind Completed (a creator can be paid
  // before the work itself wraps up), so it gets its own status below
  // instead of competing for the single "current" slot the other stages
  // share.
  const order: { key: keyof typeof stageDone; locked?: boolean }[] = [
    { key: 'agreement' },
    { key: 'shipping' },
    { key: 'script' },
    { key: 'video', locked: !scriptShared },
    { key: 'complete' },
  ];

  let currentAssigned = false;
  const status = {} as Record<keyof typeof stageDone, RowStatus>;
  for (const { key, locked } of order) {
    if (stageDone[key]) {
      status[key] = 'done';
    } else if (locked || currentAssigned) {
      status[key] = 'pending';
    } else {
      status[key] = 'current';
      currentAssigned = true;
    }
  }
  status.payment = stageDone.payment ? 'done' : 'current';

  const props: StageProps = { briefId, creatorId, brandId, journey };
  const approvalProps = { briefId, creatorId, brandId, approvals };

  const agreementSummary = journey.finalizedAt
    ? `Finalized ${formatDate(journey.finalizedAt)}`
    : journey.mouReceivedAt
      ? `MOU signed ${formatDate(journey.mouReceivedAt)}`
      : journey.signedMouUploadedAt
        ? `Signed copy uploaded ${formatDate(journey.signedMouUploadedAt)} — check it`
        : journey.mouSentAt
          ? `Agreement sent ${formatDate(journey.mouSentAt)} — awaiting signed copy`
        : journey.commercialsAgreedAt
          ? `Commercials agreed ${formatDate(journey.commercialsAgreedAt)}`
          : undefined;

  return (
    <div>
      <JourneyRow
        label={<StageLabel icon={FileSignature}>Agreement</StageLabel>}
        status={status.agreement}
        summary={agreementSummary}
      >
        <AgreementFields {...props} />
      </JourneyRow>

      <JourneyRow
        label={<StageLabel icon={Package}>Product shipping</StageLabel>}
        status={status.shipping}
        summary={
          journey.shippedAt
            ? `Shipped ${formatDate(journey.shippedAt)}${journey.deliveredAt ? `, delivered ${formatDate(journey.deliveredAt)}` : ''}`
            : undefined
        }
      >
        <ShippingFields {...props} shippingAddress={shippingAddress} />
      </JourneyRow>

      <JourneyRow
        label={<StageLabel icon={FileText}>Script</StageLabel>}
        status={status.script}
        summary={scriptShared ? 'Shared' : undefined}
      >
        <ScriptShare script={deliverables.script} creatorId={creatorId} brandId={brandId} briefId={briefId} />
        <SendApprovalControl {...approvalProps} stageLabel="Script" />
      </JourneyRow>

      <JourneyRow
        label={<StageLabel icon={Video}>Video</StageLabel>}
        status={status.video}
        summary={deliverables.video ? statusText(deliverables.video) : undefined}
      >
        <VideoFields
          deliverable={deliverables.video}
          brandId={brandId}
          briefId={briefId}
          creatorId={creatorId}
          journey={journey}
        />
        <SendApprovalControl {...approvalProps} stageLabel="Video" />
      </JourneyRow>

      <JourneyRow
        label={<StageLabel icon={CheckCircle2}>Completed</StageLabel>}
        status={status.complete}
        summary={journey.completedAt ? `Completed ${formatDate(journey.completedAt)}` : undefined}
      >
        <CompleteFields {...props} />
      </JourneyRow>

      <JourneyRow
        label={<StageLabel icon={BadgeIndianRupee}>Payment</StageLabel>}
        status={status.payment}
        summary={journey.paymentCompletedAt ? `Paid ${formatDate(journey.paymentCompletedAt)}` : undefined}
      >
        <PaymentFields {...props} />
      </JourneyRow>
    </div>
  );
}

/**
 * One creator's whole campaign journey, not just script/video: agreement
 * (commercials -> MOU -> finalized, one merged stage) -> shipping -> script
 * -> video -> completed -> payment. Collapsed overview (unchanged) is the
 * compact ChecklistRow every
 * creator card always shows; opening a card swaps in
 * CreatorJourneyDetail's vertical checklist, one stage per row, so the
 * whole journey is scannable at a glance and only the stage that actually
 * needs attention is expanded.
 */
export default function CreatorJourney({
  shortlist,
  brandId,
  briefId,
}: {
  shortlist: ShortlistEntry[];
  brandId: string;
  briefId: string;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const accepted = shortlist.filter((s) => s.decision === 'accepted');

  if (accepted.length === 0) {
    return (
      <p className={styles.muted}>
        No accepted creators yet. Once a creator is accepted, their full campaign journey — commercials through
        completion — will appear here.
      </p>
    );
  }

  return (
    <div>
      {accepted.map((s) => {
        const isExpanded = expandedId === s.creatorId;

        return (
          <div key={s.creatorId} className={styles.journeyCard}>
            <button
              type="button"
              className={styles.journeyHead}
              style={{
                width: '100%',
                background: 'none',
                border: 0,
                cursor: 'pointer',
                font: 'inherit',
                textAlign: 'left',
                flexDirection: 'column',
                alignItems: 'flex-start',
                justifyContent: 'flex-start',
                gap: '0.5rem',
              }}
              onClick={() => setExpandedId(isExpanded ? null : s.creatorId)}
            >
              <span className={styles.name}>{s.fullName}</span>
              <ChecklistRow steps={deriveChecklist(s)} />
            </button>

            {isExpanded && (
              <CreatorJourneyDetail
                briefId={briefId}
                creatorId={s.creatorId}
                brandId={brandId}
                journey={s.journey}
                deliverables={s.deliverables}
                shippingAddress={s.shippingAddress}
                approvals={s.approvals}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
