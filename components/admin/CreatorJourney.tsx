'use client';

import { todayIST } from '@/lib/dates';
import { useEffect, useState, useTransition, type ReactNode } from 'react';
import { BadgeCheck, Check, BadgeIndianRupee, FileSignature, Package, FileText, Video, CheckCircle2, type LucideIcon } from 'lucide-react';
import Button from '@/components/shared/Button';
import StepTracker, { type Step } from '@/components/shared/StepTracker';
import DeliverableReview from './DeliverableReview';
import ScriptShare from './ScriptShare';
import {
  sendMou,
  receiveMou,
  uploadAgreement,
  acceptSignedAgreement,
  requestNewSignedAgreement,
  updateShipping,
  markCreatorCompleted,
  undoCreatorCompleted,
  markPaymentComplete,
  setVideoDueDate,
} from '@/app/actions/journey';
import { sendBriefApprovalRequest } from '@/app/actions/approvals';
import { saveInvoiceLink } from '@/app/actions/tracker';
import { useConfirm } from '@/components/shared/useConfirm';
import StatusPill from '@/components/shared/StatusPill';
import FilePreview from '@/components/shared/FilePreview';
import { ProductReturn, ProductsEditor } from './CreatorDetailsFields';
import { slotOf, videoFor, videoSummary, type ShortlistEntry, type CreatorJourney as Journey } from '@/lib/journeyStage';
import { brandVerdictFor } from '@/lib/tracker';
import type { BriefApproval, Deliverable, ShippingStatus } from '@/lib/types';
import { formatDate, formatINR } from '@/lib/utils';
import { agreementHref, linkedCopy } from '@/lib/agreementLinks';
import styles from './admin.module.css';
import { safeHref } from '@/lib/safeUrl';
import { toast } from '@/lib/toast';

const SEQUENCE = ['Submitted', 'BCN review', 'Brand approval', 'Approved'];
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
  if (d.status === 'pending_admin') {
    return [
      { label: 'Submitted', state: 'done' },
      { label: 'BCN review', state: 'current' },
      { label: 'Brand approval', state: 'pending' },
      { label: 'Approved', state: 'pending' },
    ];
  }
  if (d.status === 'pending_brand') {
    return [
      { label: 'Submitted', state: 'done' },
      { label: 'BCN review', state: 'done' },
      { label: 'Brand approval', state: 'current' },
      { label: 'Approved', state: 'pending' },
    ];
  }
  return [
    { label: 'Submitted', state: 'done' },
    { label: 'Review', state: 'done' },
    { label: 'Rejected', state: 'rejected' },
  ];
}

function statusText(d: Deliverable): string {
  switch (d.status) {
    case 'pending_admin':
      return 'Submitted, waiting for review';
    case 'pending_brand':
      return 'With the brand for final approval';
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
  defaultLink = '',
}: {
  briefId: string;
  creatorId: string;
  brandId: string;
  stageLabel: string;
  approvals: BriefApproval[];
  /** Filled in for the brand to look at, e.g. the creator's video link. */
  defaultLink?: string;
}) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState(defaultLink);
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  // `approvals` is sorted newest-first (see getApprovalsByCreator), so the
  // first match for this stage is the latest request raised for it.
  // "Video" is Video 1, from before a creator could owe more than one.
  const latest = approvals.find((a) => a.stage_label === stageLabel || (stageLabel === 'Video 1' && a.stage_label === 'Video'));

  const send = () => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => sendBriefApprovalRequest(briefId, creatorId, brandId, stageLabel, link, details));
      if (!result) return;
      if (!result.ok) setError(result.message);
      else {
        setOpen(false);
        setLink(defaultLink);
        setDetails('');
      }
    });
  };

  return (
    <div style={{ marginTop: '0.8rem', borderTop: '1px solid var(--bcm-line)', paddingTop: '0.6rem' }}>
      {latest?.status === 'pending' && (
        <StatusPill status="pending" tone="warning" label="With the brand for sign-off" />
      )}
      {latest?.status === 'approved' && (
        <p className={`${styles.journeyStatusText} u-mt-0`}>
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
                className={`${styles.filterSelect} u-flex-1`}
                placeholder="Link for the brand (optional)"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                disabled={isPending}
              />
            </div>
            <div className={`${styles.actions} u-mt-2`}>
              <input
                className={`${styles.filterSelect} u-flex-1`}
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
  const [editing, setEditing] = useState(false);
  const [showAgreement, setShowAgreement] = useState(false);
  const [showSigned, setShowSigned] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  // The PDF picked but not sent yet, shown in place so it can be checked
  // before it goes to the creator.
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const run = (action: () => Promise<{ ok: boolean; message: string }>, after?: () => void) => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => action());
      if (!result) return;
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
        setEditing(false);
      }
    );
  };

  const agreementFile = journey.mouHasFile ? agreementHref(briefId, creatorId, 'agreement') : null;
  const agreementLink = agreementFile ?? journey.mouLink;
  // The signed copy: a file through our route, or the link the creator sent.
  const signedFile = journey.hasSignedMou && !journey.signedMouLink ? agreementHref(briefId, creatorId, 'signed') : null;
  const signedLink = signedFile ?? safeHref(journey.signedMouLink) ?? null;
  const typedLink = safeHref(link.trim());

  const uploadControls = (
    <>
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
              title: editing ? 'Replace the agreement with this PDF?' : 'Send this agreement to the creator?',
              message: editing
                ? `${file?.name ?? 'The PDF'} replaces what you sent before. The creator is emailed to read and sign it, and any signed copy of the old one is cleared.`
                : `${file?.name ?? 'The PDF'} is uploaded, and the creator is emailed to read, sign and send it back.`,
              confirmLabel: editing ? 'Replace and email them' : 'Upload and email them',
            },
            upload
          )
        }
      >
        {isPending ? 'Uploading' : editing ? 'Replace with this PDF' : 'Upload and send to creator'}
      </Button>
    </div>
    {previewUrl && <FilePreview src={previewUrl} title="The agreement you're about to send" />}
    </>
  );

  /** Sending the agreement, the first time or when editing it: a PDF
   *  (shown before it goes) or a link (opened to check). */
  const sendControls = (
    <>
      {uploadControls}
      <div className={styles.actions}>
        <input
          className={`${styles.filterSelect} u-flex-1`}
          placeholder="Or paste a link to the agreement"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          disabled={isPending}
        />
        {typedLink && (
          <a href={typedLink} target="_blank" rel="noopener noreferrer" className={styles.socialLink}>
            Open to check
          </a>
        )}
        <Button
          variant="ghost"
          size="small"
          disabled={isPending || (editing && !link.trim())}
          onClick={() =>
            confirm(
              editing
                ? {
                    title: 'Replace the agreement with this link?',
                    message:
                      'The link replaces what you sent before. The creator is emailed to read and sign it, and any signed copy of the old one is cleared.',
                    confirmLabel: 'Replace and email them',
                  }
                : {
                    title: 'Mark the agreement as sent?',
                    message: link.trim()
                      ? 'The creator is emailed the agreement link to sign.'
                      : 'The creator is emailed that their agreement is ready to sign. Add the link first if they need it.',
                    confirmLabel: 'Mark sent and email them',
                  },
              () => run(() => sendMou(briefId, creatorId, brandId, link), () => setEditing(false))
            )
          }
        >
          {editing ? 'Use this link instead' : 'Mark sent'}
        </Button>
        {editing && (
          <Button variant="ghost" size="small" disabled={isPending} onClick={() => setEditing(false)}>
            Cancel
          </Button>
        )}
      </div>
    </>
  );

  return (
    <>
      {!journey.mouSentAt && sendControls}

      {journey.mouSentAt && !journey.mouReceivedAt && (
        <div className={styles.mouState}>
          <p className={`${styles.journeyStatusText} u-m-0`}>
            Sent {formatDate(journey.mouSentAt)}
            {agreementFile ? (
              <>
                {' · '}
                <button type="button" className={styles.socialLink} onClick={() => setShowAgreement((v) => !v)}>
                  {showAgreement ? 'hide agreement' : 'view agreement'}
                </button>
              </>
            ) : (
              agreementLink && (
                <>
                  {' · '}
                  <a href={safeHref(agreementLink)} target="_blank" rel="noreferrer" className={styles.socialLink}>
                    view agreement
                  </a>
                </>
              )
            )}
            {!editing && (
              <>
                {' · '}
                <button type="button" className={styles.socialLink} onClick={() => setEditing(true)}>
                  edit
                </button>
              </>
            )}
          </p>
          {showAgreement && agreementFile && <FilePreview src={agreementFile} title="The agreement you sent" />}
          {editing && <div className={styles.mouEdit}>{sendControls}</div>}

          {journey.signedMouUploadedAt && signedLink ? (
            <div className={styles.mouSigned}>
              <p className={`${styles.journeyStatusText} u-m-0`}>
                <strong>
                  Signed copy {journey.signedMouLink ? 'sent as a link' : 'uploaded'} {formatDate(journey.signedMouUploadedAt)}.
                </strong>{' '}
                Check it, then accept it to unlock the creator&rsquo;s script.{' '}
                {signedFile ? (
                  <button type="button" className={styles.socialLink} onClick={() => setShowSigned((v) => !v)}>
                    {showSigned ? 'Hide it' : 'Show it'}
                  </button>
                ) : (
                  <a href={signedLink} target="_blank" rel="noreferrer" className={styles.socialLink}>
                    Open their link
                  </a>
                )}
              </p>
              {signedFile && showSigned && <FilePreview src={signedFile} title="The creator's signed copy" />}
              {askingAgain ? (
                <div className={styles.actions}>
                  <input
                    className={`${styles.filterSelect} u-flex-1`}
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
              <p className={`${styles.journeyStatusText} u-m-0 u-flex-1`}>
                {journey.signedMouFeedback
                  ? `You asked for a new copy: “${journey.signedMouFeedback}”. Waiting for the creator.`
                  : 'Waiting for the creator to send their signed copy.'}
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
        <p className={`${styles.journeyStatusText} u-mt-0`}>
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
 * The agreement. There's no rate to agree: the creator is paid the brief's
 * creator pay. Finalizing happens on its own when the agreement is signed
 * (app/actions/journey.ts). Originally: Commercials, MOU, and Finalize merged into one stage — three fields that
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
      <MouFields briefId={briefId} creatorId={creatorId} brandId={brandId} journey={journey} />
      {journey.finalizedAt && (
        <p className={`${styles.muted} u-mt-3`}>
          Locked in for the campaign {formatDate(journey.finalizedAt)}.
        </p>
      )}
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
      const result = await toast.action(() => updateShipping(briefId, creatorId, brandId, status, tracking));
      if (!result) return;
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <>
      {shippingAddress ? (
        <p className={`${styles.journeyStatusText} u-mt-0`}>
          Ship to: {shippingAddress.recipient_name}, {shippingAddress.address_line1}
          {shippingAddress.address_line2 ? `, ${shippingAddress.address_line2}` : ''}, {shippingAddress.city},{' '}
          {shippingAddress.state} {shippingAddress.pincode} · {shippingAddress.phone}
        </p>
      ) : (
        <p className={`${styles.muted} u-mt-0`}>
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
          className={`${styles.filterSelect} u-flex-1`}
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
      const result = await toast.action(() => setVideoDueDate(briefId, creatorId, brandId, date));
      if (!result) return;
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <>
      <div className={`${styles.actions} u-mb-3`}>
        <span className={overdue ? styles.overdueBadge : styles.muted}>
          {journey.videoDueDate ? `Due ${formatDate(journey.videoDueDate)}${overdue ? ' · overdue' : ''}` : 'No due date'}
        </span>
        <input
          type="date"
          min={todayIST()}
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
  brandNote,
}: {
  deliverable: Deliverable | null;
  brandId: string;
  briefId: string;
  /** The brand's "changes" note on this video, to pass on to the creator. */
  brandNote: string | null;
}) {
  if (!deliverable) {
    return <p className={styles.muted}>Not sent yet. Waiting on the creator.</p>;
  }

  return (
    <>
      <StepTracker steps={stepsForDeliverable(deliverable)} />
      <p className={styles.journeyStatusText}>{statusText(deliverable)}</p>
      {deliverable.status === 'rejected' && deliverable.feedback && (
        <p className={styles.journeyFeedback}>&ldquo;{deliverable.feedback}&rdquo;</p>
      )}
      <DeliverableReview deliverable={deliverable} brandId={brandId} briefId={briefId} suggestedFeedback={brandNote} />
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
      const result = await toast.action(() => markCreatorCompleted(briefId, creatorId, brandId));
      if (!result) return;
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <>
      {journey.completedAt ? (
        <p className={`${styles.journeyStatusText} u-mt-0`}>
          Completed {formatDate(journey.completedAt)}
          {!journey.paymentCompletedAt && (
            <>
              {' · '}
              <button
                type="button"
                className={styles.socialLink}
                disabled={isPending}
                onClick={() =>
                  confirm(
                    {
                      title: 'Undo marking this creator completed?',
                      message: 'They go back to where they were before. They are not emailed again.',
                      confirmLabel: 'Undo',
                    },
                    () =>
                      startTransition(async () => {
                        setError('');
                        const result = await toast.action(() => undoCreatorCompleted(briefId, creatorId, brandId));
                        if (!result) return;
                        if (!result.ok) setError(result.message);
                      })
                  )
                }
              >
                undo
              </button>
            </>
          )}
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

/**
 * Paying the creator: what they're owed, their invoice and "Mark payment
 * done", in one place. Owners see and add the invoice link; the internal
 * team, who don't see payment details, sees only whether it has come in.
 */
function PaymentFields({
  briefId,
  creatorId,
  brandId,
  journey,
  pay,
  tracking,
  canSeePayments,
}: StageProps & { pay: number | null; tracking: ShortlistEntry['tracking']; canSeePayments: boolean }) {
  const [invoice, setInvoice] = useState(tracking?.invoiceLink ?? '');
  const [editing, setEditing] = useState(!tracking?.invoiceLink);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  const invoiceIn = Boolean(tracking?.invoiceReceivedAt);

  const markPaid = () => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => markPaymentComplete(briefId, creatorId, brandId));
      if (!result) return;
      if (!result.ok) setError(result.message);
    });
  };

  const saveInvoice = () => {
    setError('');
    setNotice('');
    startTransition(async () => {
      const result = await toast.action(() => saveInvoiceLink(briefId, creatorId, brandId, invoice));
      if (!result) return;
      if (!result.ok) setError(result.message);
      else {
        setNotice(result.message);
        setEditing(!invoice.trim());
      }
    });
  };

  return (
    <>
      <p className={`${styles.journeyStatusText} u-mt-0`}>
        Pay: {pay !== null ? <strong>{formatINR(pay)}</strong> : 'not set (add the creator pay on the Brief tab)'}
      </p>

      <p className={`${styles.groupLabel} u-mt-3`}>
        Invoice
      </p>
      {canSeePayments ? (
        <>
          {tracking?.invoiceLink && !editing ? (
            <p className={`${styles.journeyStatusText} u-mt-0`}>
              Received {formatDate(tracking.invoiceReceivedAt!)} ·{' '}
              <a
                href={linkedCopy(tracking.invoiceLink) ? safeHref(tracking.invoiceLink) : agreementHref(briefId, creatorId, 'invoice')}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialLink}
              >
                open invoice
              </a>{' '}
              ·{' '}
              <button type="button" className={styles.socialLink} onClick={() => setEditing(true)}>
                change
              </button>
            </p>
          ) : (
            <div className={styles.actions}>
              <input
                className={`${styles.filterSelect} u-flex-1`}
                placeholder="Paste the link to their invoice (Drive, PDF)"
                value={invoice}
                onChange={(e) => setInvoice(e.target.value)}
                disabled={isPending}
                aria-label="Invoice link"
              />
              <Button
                variant="secondary"
                size="small"
                disabled={isPending || invoice.trim() === (tracking?.invoiceLink ?? '')}
                onClick={() =>
                  confirm(
                    {
                      title: invoice.trim() ? 'Save this invoice link?' : 'Remove the invoice link?',
                      message: 'Only owners see it. The creator is not emailed.',
                      confirmLabel: invoice.trim() ? 'Save invoice' : 'Remove it',
                    },
                    saveInvoice
                  )
                }
              >
                {isPending ? 'Saving' : 'Save'}
              </Button>
            </div>
          )}
        </>
      ) : (
        <p className={`${styles.journeyStatusText} u-mt-0`}>
          {invoiceIn ? `Received ${formatDate(tracking!.invoiceReceivedAt!)}` : 'Not in yet'}
        </p>
      )}

      <div className="u-mt-3">
        {journey.paymentCompletedAt ? (
          <p className={`${styles.journeyStatusText} u-mt-0`}>
            Paid {formatDate(journey.paymentCompletedAt)}
          </p>
        ) : (
          <Button
            variant="primary"
            size="small"
            disabled={isPending}
            onClick={() =>
              confirm(
                {
                  title: `Mark payment as done${pay !== null ? ` (${formatINR(pay)})` : ''}?`,
                  message: `${invoiceIn ? 'Their invoice is in.' : 'No invoice from them yet.'} Only once the money has actually been sent. The creator is emailed that they have been paid.`,
                  confirmLabel: 'Mark paid and email them',
                },
                markPaid
              )
            }
          >
            Mark payment done
          </Button>
        )}
      </div>
      {error && <p className={styles.queueError}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk}>{notice}</p>}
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
export default function CreatorJourneyDetail({
  briefId,
  creatorId,
  brandId,
  journey,
  deliverables,
  shippingAddress,
  approvals,
  productNeeded,
  productReturn,
  pay,
  tracking,
  canSeePayments,
}: StageProps & {
  deliverables: ShortlistEntry['deliverables'];
  shippingAddress: ShortlistEntry['shippingAddress'];
  approvals: ShortlistEntry['approvals'];
  /** No product on the brief: no shipping step. */
  productNeeded: boolean;
  /** The product goes back after the shoot (briefs.product_return). */
  productReturn: boolean;
  /** What they're paid (lib/tracker payFor), shown on the Payment step. */
  pay: number | null;
  /** Their invoice, from the tracker (migration 0048). */
  tracking: ShortlistEntry['tracking'];
  /** Owners: the invoice link itself, not just whether it came in. */
  canSeePayments: boolean;
}) {
  const scriptShared = deliverables.scripts.length > 0;
  const videos = videoSummary(deliverables);
  const slots = Array.from({ length: videos.expected }, (_, i) => i + 1);
  const many = videos.expected > 1;
  // The brand's "changes" note on one video, to pass on to the creator.
  const brandNoteFor = (video: Deliverable | null) => {
    if (!video) return null;
    const verdict = brandVerdictFor(approvals, video);
    return verdict?.status === 'changes_requested' ? verdict.brand_note : null;
  };

  const stageDone = {
    agreement: Boolean(journey.mouReceivedAt || journey.finalizedAt),
    shipping: !productNeeded || journey.shippingStatus !== 'not_shipped',
    script: scriptShared,
    // Videos: every one through BCN's review (with the brand or approved).
    video: slots.every((n) => {
      const v = videoFor(deliverables, n);
      return v?.status === 'pending_brand' || v?.status === 'approved';
    }),
    brand: videos.allApproved,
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
    { key: 'brand', locked: videos.submitted === 0 },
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
  // Open once the creator is marked done (the usual time to pay); before
  // that it's folded, but still opens with a click to pay early.
  status.payment = stageDone.payment ? 'done' : journey.completedAt ? 'current' : 'pending';

  const props: StageProps = { briefId, creatorId, brandId, journey };
  const approvalProps = { briefId, creatorId, brandId, approvals };

  const agreementSummary = journey.finalizedAt
    ? `Finalized ${formatDate(journey.finalizedAt)}`
    : journey.mouReceivedAt
      ? `MOU signed ${formatDate(journey.mouReceivedAt)}`
      : journey.signedMouUploadedAt
        ? `Signed copy uploaded ${formatDate(journey.signedMouUploadedAt)} · check it`
        : journey.mouSentAt
          ? `Agreement sent ${formatDate(journey.mouSentAt)} · waiting for the signed copy`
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

      {productNeeded && (
        <JourneyRow
          label={<StageLabel icon={Package}>Product shipping</StageLabel>}
          status={status.shipping}
          summary={
            journey.shippedAt
              ? `Shipped ${formatDate(journey.shippedAt)}${journey.deliveredAt ? `, delivered ${formatDate(journey.deliveredAt)}` : ''}${
                  productReturn ? (tracking?.productReturnedAt ? ', returned' : ', to be returned') : ''
                }`
              : undefined
          }
        >
          <ShippingFields {...props} shippingAddress={shippingAddress} />
          <ProductsEditor briefId={briefId} brandId={brandId} creatorId={creatorId} tracking={tracking} />
          {productReturn && <ProductReturn briefId={briefId} brandId={brandId} creatorId={creatorId} tracking={tracking} />}
        </JourneyRow>
      )}

      <JourneyRow
        label={<StageLabel icon={FileText}>{many ? 'Scripts' : 'Script'}</StageLabel>}
        status={status.script}
        summary={
          scriptShared ? (many ? `${deliverables.scripts.length} shared` : 'Shared') : undefined
        }
      >
        {many && (
          <p className={`${styles.muted} u-mt-0`}>
            One script for each video, or just Video 1&rsquo;s: it&rsquo;s used for every video without its own.
          </p>
        )}
        {slots.map((slot) => (
          <div key={slot} className={many ? styles.slotBlock : undefined}>
            {many && <p className={styles.groupLabel}>Video {slot} script{slot > 1 ? ' (optional)' : ''}</p>}
            <ScriptShare
              script={deliverables.scripts.find((d) => slotOf(d) === slot) ?? null}
              slot={slot}
              creatorId={creatorId}
              brandId={brandId}
              briefId={briefId}
            />
          </div>
        ))}
        <SendApprovalControl {...approvalProps} stageLabel="Script" />
      </JourneyRow>

      <JourneyRow
        label={<StageLabel icon={Video}>{many ? 'Videos' : 'Video'}</StageLabel>}
        status={status.video}
        summary={
          many
            ? `${videos.approved} of ${videos.expected} approved${videos.inReview ? `, ${videos.inReview} in review` : ''}`
            : deliverables.videos[0]
              ? statusText(deliverables.videos[0])
              : undefined
        }
      >
        {!videos.allApproved && <VideoDueDate briefId={briefId} creatorId={creatorId} brandId={brandId} journey={journey} />}
        {slots.map((slot) => {
          const video = videoFor(deliverables, slot);
          return (
            <div key={slot} className={many ? styles.slotBlock : undefined}>
              {many && <p className={styles.groupLabel}>Video {slot}</p>}
              <VideoFields deliverable={video} brandId={brandId} briefId={briefId} brandNote={brandNoteFor(video)} />
            </div>
          );
        })}
      </JourneyRow>

      <JourneyRow
        label={<StageLabel icon={BadgeCheck}>Brand approval</StageLabel>}
        status={status.brand}
        summary={
          videos.allApproved
            ? `${many ? 'All videos' : 'Video'} approved by the brand`
            : videos.submitted > 0
              ? `${videos.approved} of ${videos.expected} approved`
              : undefined
        }
      >
        <p className={`${styles.muted} u-mt-0`}>
          The brand has the final say on every video. Approving one in Videos sends it to their Approvals.
        </p>
        {slots.map((slot) => {
          const video = videoFor(deliverables, slot);
          const verdict = video ? brandVerdictFor(approvals, video) : null;
          return (
            <p key={slot} className={styles.journeyStatusText}>
              {many && <strong>Video {slot}: </strong>}
              {!video || video.status === 'pending_admin' || video.status === 'rejected'
                ? 'Not sent yet. BCN reviews it first.'
                : video.status === 'approved'
                  ? `Approved${video.brand_decided_at ? ` ${formatDate(video.brand_decided_at)}` : ''}.`
                  : verdict?.status === 'changes_requested'
                    ? `The brand asked for changes${verdict.brand_note ? `: “${verdict.brand_note}”` : ''}. Pass it on with Ask for reshoot in Videos.`
                    : `With the brand${verdict ? ` since ${formatDate(verdict.created_at)}` : ''}.`}
            </p>
          );
        })}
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
        summary={
          journey.paymentCompletedAt
            ? `Paid ${formatDate(journey.paymentCompletedAt)}`
            : tracking?.invoiceReceivedAt
              ? 'Invoice in'
              : undefined
        }
      >
        <PaymentFields {...props} pay={pay} tracking={tracking} canSeePayments={canSeePayments} />
      </JourneyRow>
    </div>
  );
}
