'use client';

import { useState, useTransition } from 'react';
import { BadgeIndianRupee } from 'lucide-react';
import Button from '@/components/shared/Button';
import StepTracker, { type Step } from '@/components/shared/StepTracker';
import DeliverableReview from './DeliverableReview';
import ScriptShare from './ScriptShare';
import {
  recordCommercials,
  sendMou,
  receiveMou,
  finalizeCreator,
  updateShipping,
  markCreatorCompleted,
  markPaymentComplete,
} from '@/app/actions/journey';
import ChecklistRow from '@/components/shared/ChecklistRow';
import { deriveChecklist, type ShortlistEntry, type CreatorJourney as Journey } from '@/lib/journeyStage';
import type { Deliverable, ShippingStatus } from '@/lib/types';
import { formatDate } from '@/lib/utils';
import styles from './admin.module.css';

const SEQUENCE = ['Submitted', 'Admin review', 'Approved'];
const SHIPPING_LABEL: Record<ShippingStatus, string> = {
  not_shipped: 'Not shipped',
  shipped: 'Shipped',
  delivered: 'Delivered',
};

/** Maps the deliverable's real status/revision/rejected_by onto step states
 *  — the tracker itself has no idea what any of this means, this is the one
 *  place that translates the DB's state machine into a visual sequence. */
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
    case 'pending_brand':
      return 'Waiting for your review';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Awaiting creator resubmission';
  }
}

function VideoTrack({
  deliverable,
  locked,
  brandId,
  briefId,
}: {
  deliverable: Deliverable | null;
  locked: boolean;
  brandId: string;
  briefId: string;
}) {
  return (
    <div className={styles.journeyTrack}>
      <p className={styles.journeyTrackLabel}>Video</p>

      {locked && <p className={styles.muted}>🔒 Locked — unlocks once a script has been shared.</p>}
      {!locked && !deliverable && <p className={styles.muted}>Not submitted — awaiting creator.</p>}

      {!locked && deliverable && (
        <>
          <StepTracker steps={stepsForDeliverable(deliverable)} />
          <p className={styles.journeyStatusText}>{statusText(deliverable)}</p>
          {deliverable.status === 'rejected' && deliverable.feedback && (
            <p className={styles.journeyFeedback}>&ldquo;{deliverable.feedback}&rdquo;</p>
          )}
          <DeliverableReview deliverable={deliverable} brandId={brandId} briefId={briefId} />
        </>
      )}
    </div>
  );
}

interface StageProps {
  briefId: string;
  creatorId: string;
  brandId: string;
  journey: Journey;
}

function CommercialsSection({ briefId, creatorId, brandId, journey }: StageProps) {
  const [rate, setRate] = useState(journey.commercialRate ?? '');
  const [notes, setNotes] = useState(journey.commercialNotes ?? '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const save = () => {
    setError('');
    startTransition(async () => {
      const result = await recordCommercials(briefId, creatorId, brandId, rate, notes);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <div className={styles.journeyTrack}>
      <p className={styles.journeyTrackLabel}>Commercials</p>
      {journey.commercialsAgreedAt && (
        <p className={styles.journeyStatusText}>Agreed {formatDate(journey.commercialsAgreedAt)}</p>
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
        <Button variant="secondary" size="small" disabled={isPending} onClick={save}>
          {journey.commercialsAgreedAt ? 'Update' : 'Record commercials'}
        </Button>
      </div>
      {error && <p className={styles.queueError}>{error}</p>}
    </div>
  );
}

function MouSection({ briefId, creatorId, brandId, journey }: StageProps) {
  const [link, setLink] = useState(journey.mouLink ?? '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const send = () => {
    setError('');
    startTransition(async () => {
      const result = await sendMou(briefId, creatorId, brandId, link);
      if (!result.ok) setError(result.message);
    });
  };

  const receive = () => {
    setError('');
    startTransition(async () => {
      const result = await receiveMou(briefId, creatorId, brandId);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <div className={styles.journeyTrack}>
      <p className={styles.journeyTrackLabel}>MOU</p>

      {!journey.mouSentAt && (
        <div className={styles.actions}>
          <input
            className={styles.filterSelect}
            style={{ flex: 1 }}
            placeholder="Link to the MOU doc (optional)"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            disabled={isPending}
          />
          <Button variant="secondary" size="small" disabled={isPending} onClick={send}>
            Mark sent
          </Button>
        </div>
      )}

      {journey.mouSentAt && !journey.mouReceivedAt && (
        <div className={styles.actions}>
          <p className={styles.journeyStatusText} style={{ margin: 0 }}>
            Sent {formatDate(journey.mouSentAt)}
            {journey.mouLink && (
              <>
                {' — '}
                <a href={journey.mouLink} target="_blank" rel="noreferrer" className={styles.socialLink}>
                  view
                </a>
              </>
            )}
          </p>
          <Button variant="secondary" size="small" disabled={isPending} onClick={receive}>
            Mark received
          </Button>
        </div>
      )}

      {journey.mouReceivedAt && (
        <p className={styles.journeyStatusText}>
          Sent {formatDate(journey.mouSentAt!)}, received {formatDate(journey.mouReceivedAt)}
        </p>
      )}

      {error && <p className={styles.queueError}>{error}</p>}
    </div>
  );
}

function FinalizeSection({ briefId, creatorId, brandId, journey }: StageProps) {
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const finalize = () => {
    setError('');
    startTransition(async () => {
      const result = await finalizeCreator(briefId, creatorId, brandId);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <div className={styles.journeyTrack}>
      <p className={styles.journeyTrackLabel}>Creator finalized</p>
      {journey.finalizedAt ? (
        <p className={styles.journeyStatusText}>Finalized {formatDate(journey.finalizedAt)}</p>
      ) : (
        <Button variant="secondary" size="small" disabled={isPending} onClick={finalize}>
          Mark finalized
        </Button>
      )}
      {error && <p className={styles.queueError}>{error}</p>}
    </div>
  );
}

function ShippingSection({ briefId, creatorId, brandId, journey }: StageProps) {
  const [status, setStatus] = useState<ShippingStatus>(journey.shippingStatus);
  const [tracking, setTracking] = useState(journey.shippingTracking ?? '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const save = () => {
    setError('');
    startTransition(async () => {
      const result = await updateShipping(briefId, creatorId, brandId, status, tracking);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <div className={styles.journeyTrack}>
      <p className={styles.journeyTrackLabel}>Product shipping</p>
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
        <Button variant="secondary" size="small" disabled={isPending} onClick={save}>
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
    </div>
  );
}

function CompleteSection({ briefId, creatorId, brandId, journey }: StageProps) {
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const complete = () => {
    setError('');
    startTransition(async () => {
      const result = await markCreatorCompleted(briefId, creatorId, brandId);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <div className={styles.journeyTrack}>
      <p className={styles.journeyTrackLabel}>Completed</p>
      {journey.completedAt ? (
        <p className={styles.journeyStatusText}>Completed {formatDate(journey.completedAt)}</p>
      ) : (
        <Button variant="secondary" size="small" disabled={isPending} onClick={complete}>
          Mark creator completed
        </Button>
      )}
      {error && <p className={styles.queueError}>{error}</p>}
    </div>
  );
}

function PaymentSection({ briefId, creatorId, brandId, journey }: StageProps) {
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const markPaid = () => {
    setError('');
    startTransition(async () => {
      const result = await markPaymentComplete(briefId, creatorId, brandId);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <div className={styles.journeyTrack}>
      <p className={styles.journeyTrackLabel}>
        <BadgeIndianRupee size={15} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: '0.35rem' }} />
        Payment
      </p>
      {journey.paymentCompletedAt ? (
        <p className={styles.journeyStatusText}>Paid {formatDate(journey.paymentCompletedAt)}</p>
      ) : !journey.completedAt ? (
        <p className={styles.muted}>Mark the creator completed first — payment is the last step.</p>
      ) : (
        <Button variant="secondary" size="small" disabled={isPending} onClick={markPaid}>
          Mark payment done
        </Button>
      )}
      {error && <p className={styles.queueError}>{error}</p>}
    </div>
  );
}

/**
 * One creator's whole campaign journey, not just script/video: commercials
 * -> MOU -> finalized -> shipping -> script -> video -> completed. Every
 * externally-happening stage (commercials, MOU, shipping, finalized) is a
 * single "record now" action, not a form — admin is recording that
 * something already happened outside the platform, not driving a workflow
 * inside it. Script/video reuse the tri-party approval system unchanged.
 * Collapsed to a compact checklist row by default; expand for the full
 * history and the actions that record each stage.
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
        const scriptShared = Boolean(s.deliverables.script);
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
              <div>
                <CommercialsSection briefId={briefId} creatorId={s.creatorId} brandId={brandId} journey={s.journey} />
                <MouSection briefId={briefId} creatorId={s.creatorId} brandId={brandId} journey={s.journey} />
                <FinalizeSection briefId={briefId} creatorId={s.creatorId} brandId={brandId} journey={s.journey} />
                <ShippingSection briefId={briefId} creatorId={s.creatorId} brandId={brandId} journey={s.journey} />
                <ScriptShare
                  script={s.deliverables.script}
                  creatorId={s.creatorId}
                  brandId={brandId}
                  briefId={briefId}
                />
                <VideoTrack
                  deliverable={s.deliverables.video}
                  locked={!scriptShared}
                  brandId={brandId}
                  briefId={briefId}
                />
                <CompleteSection briefId={briefId} creatorId={s.creatorId} brandId={brandId} journey={s.journey} />
                <PaymentSection briefId={briefId} creatorId={s.creatorId} brandId={brandId} journey={s.journey} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
