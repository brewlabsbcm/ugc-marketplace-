'use client';

import { todayIST } from '@/lib/dates';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import FormField from '@/components/shared/FormField';
import MultiSelect from '@/components/shared/MultiSelect';
import Button from '@/components/shared/Button';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import { useConfirm } from '@/components/shared/useConfirm';
import BriefStatusPill from './BriefStatusPill';
import {
  updateBrief,
  deleteBrief,
  returnBriefToBrand,
  declineBriefRequest,
  type BriefFormInput,
  type BriefSaveIntent,
} from '@/app/actions/brief';
import type { Category, BriefOrigin, BriefReviewStatus, ContentFormat, SocialPlatform } from '@/lib/types';
import { CONTENT_FORMAT_LABELS, parseWholeNumber } from '@/lib/schemas/brief';
import { SOCIAL_PLATFORMS } from '@/lib/schemas/creator';
import { PLATFORM_LABELS } from '@/lib/options';
import { ROUTES } from '@/lib/routes';
import { adminBriefStatus } from '@/lib/nextStep';
import { cx, formatDate } from '@/lib/utils';
import { briefWork, workText } from '@/lib/pieces';
import styles from './admin.module.css';
import { safeHref } from '@/lib/safeUrl';
import { toast } from '@/lib/toast';

/** What the brand asked for when it sent the brief. Shown to admin as
 *  read-only facts, never as inputs: these are the brand's answers. */
export interface BrandAsk {
  creatorsNeeded: number | null;
  videosNeeded: number | null;
  staticsNeeded: number | null;
  contentFormat: ContentFormat[] | null;
  productNeeded: boolean;
  productDetails: string | null;
  productUnits: number | null;
  productReturn: boolean;
  referenceLinks: string[];
  referenceFiles: { id: string; name: string }[];
}

type StepState = 'done' | 'current' | 'pending';

/** Take the brief on, then add creators: where it stands. */
function FlowSteps({ steps }: { steps: { label: string; state: StepState }[] }) {
  return (
    <ol className={styles.flowSteps}>
      {steps.map((step, i) => (
        <li key={step.label} className={styles.flowStep} data-state={step.state}>
          <span className={styles.flowDot} aria-hidden="true">
            {step.state === 'done' ? <Check size={12} strokeWidth={3} /> : i + 1}
          </span>
          <span>{step.label}</span>
        </li>
      ))}
    </ol>
  );
}

function Facts({ facts }: { facts: [string, string][] }) {
  return (
    <dl className={styles.brandAskList}>
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * One brief as BCN edits it: what the brand asked for, the brief creators
 * read, and who can see it in Find work. Choosing creators and opening it to
 * apply are done from the campaign.
 */
export default function BriefForm({
  brandId,
  briefId,
  initialValues,
  categories,
  origin,
  reviewStatus,
  openForApplications,
  acceptedCount,
  createdAt,
  brandAsk,
  returned = null,
  campaignDue = null,
  nextHref,
}: {
  brandId: string;
  briefId: string;
  initialValues: {
    title: string;
    message: string;
    deliverables?: string | null;
    deadline?: string | null;
    requiredPlatform?: SocialPlatform[] | null;
    targetCategoryIds?: string[];
    /** What each creator is asked for, the start of every new offer. */
    creatorsNeeded?: number | null;
    videosNeeded?: number | null;
    staticsNeeded?: number | null;
    scriptLink?: string | null;
  };
  categories: Category[];
  origin: BriefOrigin;
  reviewStatus: BriefReviewStatus;
  openForApplications: boolean;
  acceptedCount: number;
  createdAt: string;
  brandAsk: BrandAsk;
  /** Sent back to the brand with questions (migration 0049): back in their
   *  drafts until they send it again, so nothing here can move it on. */
  returned?: { note: string | null; at: string } | null;
  /** The campaign's deadline: the brief can't be due after it. */
  campaignDue?: string | null;
  /** Where accepting goes next: the creators step. */
  nextHref?: string;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialValues.title);
  const [message, setMessage] = useState(initialValues.message);
  const [deliverables, setDeliverables] = useState(initialValues.deliverables ?? '');
  const [deadline, setDeadline] = useState(initialValues.deadline ?? '');
  const [videosNeeded, setVideosNeeded] = useState(
    initialValues.videosNeeded != null ? String(initialValues.videosNeeded) : ''
  );
  const [creatorsNeeded, setCreatorsNeeded] = useState(initialValues.creatorsNeeded != null ? String(initialValues.creatorsNeeded) : '');
  const [scriptLink, setScriptLink] = useState(initialValues.scriptLink ?? '');
  const [staticsNeeded, setStaticsNeeded] = useState(initialValues.staticsNeeded != null ? String(initialValues.staticsNeeded) : '');
  const [requiredPlatforms, setRequiredPlatforms] = useState<Set<SocialPlatform>>(
    new Set(initialValues.requiredPlatform ?? [])
  );
  const [targetCategoryIds, setTargetCategoryIds] = useState<Set<string>>(
    new Set(initialValues.targetCategoryIds ?? [])
  );
  const [openToAllCategories, setOpenToAllCategories] = useState((initialValues.targetCategoryIds ?? []).length === 0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnNote, setReturnNote] = useState('');
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [busy, setBusy] = useState<BriefSaveIntent | 'return' | null>(null);
  const [isSaving, startSaving] = useTransition();
  const [isDeleting, startDeleting] = useTransition();

  const status = adminBriefStatus({ origin, review_status: reviewStatus, open_for_applications: openForApplications }, acceptedCount);
  const isRequest = status.key === 'request';
  const isDeclined = status.key === 'declined';

  const [confirm, confirmDialog] = useConfirm();

  /** Saving is an edit; accepting reaches the brand, so it asks first. */
  const askAccept = () =>
    confirm(
      {
        title: 'Accept this request?',
        message: 'The brand is emailed that you have accepted their brief.',
        confirmLabel: 'Accept and email the brand',
      },
      () => run('accept')
    );

  const run = (intent: BriefSaveIntent) => {
    setError('');
    setNotice('');
    const input: BriefFormInput = {
      title,
      message,
      deliverables,
      deadline,
      creatorsNeeded: parseWholeNumber(creatorsNeeded),
      scriptLink,
      videosNeeded: parseWholeNumber(videosNeeded),
      staticsNeeded: parseWholeNumber(staticsNeeded),
      requiredPlatform: Array.from(requiredPlatforms),
      targetCategoryIds: openToAllCategories ? [] : Array.from(targetCategoryIds),
    };

    setBusy(intent);
    startSaving(async () => {
      const result = await toast.action(() => updateBrief(briefId, brandId, input, intent));
      if (!result) return;
      setBusy(null);
      if (!result.ok) setError(result.message);
      else {
        setNotice(result.message);
        if (intent === 'accept' && nextHref) router.push(nextHref);
        else router.refresh();
      }
    });
  };

  const sendBack = () => {
    setError('');
    setNotice('');
    setBusy('return');
    startSaving(async () => {
      const result = await toast.action(() => returnBriefToBrand(briefId, brandId, returnNote));
      if (!result) return;
      setBusy(null);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setReturnOpen(false);
      setReturnNote('');
      router.push(ROUTES.admin.briefRequests);
    });
  };

  const decline = () => {
    setError('');
    setBusy('return');
    startSaving(async () => {
      const result = await toast.action(() => declineBriefRequest(briefId, brandId, declineReason));
      setBusy(null);
      if (!result) return;
      setDeclineOpen(false);
      if (!result.ok) setError(result.message);
      else router.push(ROUTES.admin.briefRequests);
    });
  };

  const remove = () => {
    startDeleting(async () => {
      const result = await toast.action(() => deleteBrief(briefId, brandId));
      if (!result) return;
      if (!result.ok) {
        setDeleteConfirmOpen(false);
        setError(result.message);
      } else {
        router.push(ROUTES.admin.briefs);
      }
    });
  };

  const isPending = isSaving || isDeleting;

  // The two things BCN does to a brief: take it on, then choose creators for it.
  const stepLabels = [origin === 'brand' ? 'Review the request' : 'Brief created', 'Add creators'];
  const steps: { label: string; state: StepState }[] = stepLabels.map((label, i) => ({ label, state: i === 0 ? (isRequest ? 'current' : 'done') : isRequest ? 'pending' : 'current' }));

  const askFacts: [string, string][] = [];
  if (brandAsk.creatorsNeeded !== null) askFacts.push(['Creators', String(brandAsk.creatorsNeeded)]);
  if (brandAsk.videosNeeded !== null || brandAsk.staticsNeeded) askFacts.push(['Each creator makes', workText(briefWork({ videos_needed: brandAsk.videosNeeded, statics_needed: brandAsk.staticsNeeded }))]);
  if (brandAsk.contentFormat?.length) {
    askFacts.push(['Content format', brandAsk.contentFormat.map((f) => CONTENT_FORMAT_LABELS[f]).join(', ')]);
  }
  if (brandAsk.productNeeded) {
    askFacts.push([
      'Product',
      [
        brandAsk.productDetails,
        brandAsk.productUnits !== null && `${brandAsk.productUnits} unit${brandAsk.productUnits === 1 ? '' : 's'}`,
        brandAsk.productReturn ? 'returned after the shoot' : 'creators keep it',
      ]
        .filter(Boolean)
        .join(' · '),
    ]);
  }
  const hasReferences = brandAsk.referenceLinks.length > 0 || brandAsk.referenceFiles.length > 0;

  return (
    <div>
      {error && <p className={styles.queueError}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk}>{notice}</p>}

      <div className={styles.card}>
        <div className={styles.sectionHead}>
          <p className={`${styles.cardTitle} u-mb-0`}>
            {origin === 'brand' ? `Request from the brand · ${formatDate(createdAt)}` : `Created by BCN · ${formatDate(createdAt)}`}
          </p>
          <BriefStatusPill
            brief={{ origin, review_status: reviewStatus, open_for_applications: openForApplications }}
            acceptedCount={acceptedCount}
          />
        </div>

        {returned ? (
          <div className={`${styles.warningBox} u-mt-3 u-block`}>
            <strong>With the brand since {formatDate(returned.at)}.</strong> You sent it back with: &ldquo;{returned.note}&rdquo;.
            It comes back to Requests when they send it again.
          </div>
        ) : isDeclined ? (
          <p className={`${styles.muted} u-mt-3`}>
            You declined this request.
          </p>
        ) : (
          <FlowSteps steps={steps} />
        )}

        {origin === 'brand' && (askFacts.length > 0 || hasReferences) && (
          <div className={styles.brandAsk}>
            <p className={styles.filterLabel}>What the brand asked for</p>
            <Facts facts={askFacts} />
            {hasReferences && (
              <div className={styles.refLinks}>
                <span className={styles.muted}>References:</span>
                {brandAsk.referenceLinks.map((link) => (
                  <a key={link} href={safeHref(link)} target="_blank" rel="noopener noreferrer" className={styles.applicantLink}>
                    {link.replace(/^https?:\/\//, '')}
                  </a>
                ))}
                {brandAsk.referenceFiles.map((f) => (
                  <a key={f.id} href={`/api/brief-references/${f.id}`} target="_blank" rel="noreferrer" className={styles.applicantLink}>
                    {f.name}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className={styles.card}>
        <p className={styles.cardTitle}>The brief</p>

        <div className="u-mb-5">
          <FormField label="Brief title" value={title} onChange={(e) => setTitle(e.target.value)} disabled={isPending} />
        </div>

        <label className={styles.filterLabel} htmlFor="brief-message">
          Brief
        </label>
        <textarea
          id="brief-message"
          className={styles.textarea}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={isPending}
          rows={5}
          placeholder="What the content is for and how it should feel."
        />

        <label className={`${styles.filterLabel} u-mt-4 u-block`} htmlFor="brief-deliverables">
          Notes on the deliverables
        </label>
        <textarea
          id="brief-deliverables"
          className={styles.textarea}
          value={deliverables}
          onChange={(e) => setDeliverables(e.target.value)}
          disabled={isPending}
          rows={2}
          placeholder="e.g. A hook in the first three seconds, subtitles on every video"
        />

        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginTop: '1.2rem' }}>
          <div style={{ flex: '1 1 200px' }}>
            <FormField
              label="Deadline"
              type="date"
              min={todayIST()}
              max={campaignDue ?? undefined}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              disabled={isPending}
            />
            {campaignDue && <p className={`${styles.muted} u-mt-2 u-text-sm`}>The campaign is due {formatDate(campaignDue)}.</p>}
            <div className="u-mt-4">
              <FormField label="Creators" type="number" inputMode="numeric" min={1} value={creatorsNeeded} onChange={(e) => setCreatorsNeeded(e.target.value)} disabled={isPending} />
            </div>
            <div className="u-mt-4">
              <FormField
                label="Videos per creator"
                type="number"
                inputMode="numeric"
                min={1}
                max={20}
                value={videosNeeded}
                onChange={(e) => setVideosNeeded(e.target.value)}
                disabled={isPending}
              />
            </div>
            <div className="u-mt-4">
              <FormField label="Statics per creator" type="number" inputMode="numeric" min={1} max={20} value={staticsNeeded} onChange={(e) => setStaticsNeeded(e.target.value)} disabled={isPending} />
              <p className={`${styles.muted} u-mt-2 u-text-sm`}>New offers start from these numbers. Agreed deals don’t change.</p>
            </div>
          </div>
          <div className={styles.growField}>
            <MultiSelect
              label="Platforms it’s for"
              placeholder="Any platform"
              options={SOCIAL_PLATFORMS.map((p) => ({ value: p, label: PLATFORM_LABELS[p] }))}
              value={Array.from(requiredPlatforms)}
              onChange={(next) => setRequiredPlatforms(new Set(next as SocialPlatform[]))}
              disabled={isPending}
            />
            <div className="u-mt-4">
              <FormField label="Script link (optional)" type="url" value={scriptLink} onChange={(e) => setScriptLink(e.target.value)} disabled={isPending} placeholder="Shared with each creator once they sign" />
            </div>
          </div>
        </div>
      </div>

      <div className={styles.card}>
        <p className={styles.cardTitle}>Who sees it in Find work</p>
        <label className={styles.pickerRow}>
          <input
            type="checkbox"
            checked={openToAllCategories}
            onChange={(e) => setOpenToAllCategories(e.target.checked)}
            disabled={isPending}
          />
          <span className={styles.name}>Every approved creator</span>
        </label>

        {!openToAllCategories && (
          <div className={styles.pickerBlock}>
            <MultiSelect
              label="Only creators in these categories"
              placeholder="Choose categories"
              options={categories.map((c) => ({ value: c.id, label: c.label }))}
              value={Array.from(targetCategoryIds)}
              onChange={(next) => setTargetCategoryIds(new Set(next))}
              disabled={isPending}
              error={targetCategoryIds.size === 0 ? 'Pick at least one category, or tick “Every approved creator”.' : undefined}
            />
          </div>
        )}
      </div>

      {/* The next step for this brief, saving the form with it. */}
      {!returned && (
        <div className={cx(styles.card, styles.actionBar)}>
          <p className={styles.muted}>{isRequest || isDeclined ? '' : 'Creators and the brand see changes straight away.'}</p>
          <div className={styles.ctaGroup}>
            {isRequest && (
              <Button variant="ghost" size="small" disabled={isPending} onClick={() => setDeclineOpen(true)}>
                Decline
              </Button>
            )}
            {isRequest && (
              <Button variant="secondary" size="small" disabled={isPending} onClick={() => setReturnOpen(true)}>
                Send back to brand
              </Button>
            )}
            <Button variant="secondary" size="small" disabled={isPending} onClick={() => run('save')}>
              {busy === 'save' ? 'Saving' : 'Save changes'}
            </Button>
            {isRequest && (
              <Button variant="primary" size="small" disabled={isPending} onClick={askAccept}>
                {busy === 'accept' ? 'Accepting' : 'Accept request'}
              </Button>
            )}
          </div>
        </div>
      )}

      {confirmDialog}

      <ConfirmDialog
        open={declineOpen}
        title="Decline this request?"
        message="The brand is emailed your reason."
        confirmLabel="Decline"
        danger
        isPending={busy === 'return'}
        onConfirm={decline}
        onCancel={() => setDeclineOpen(false)}
      >
        <textarea className={`${styles.textarea} u-mb-4`} rows={3} value={declineReason} onChange={(e) => setDeclineReason(e.target.value)} placeholder="Reason" aria-label="Reason for the brand" />
      </ConfirmDialog>

      <ConfirmDialog
        open={returnOpen}
        title="Send this request back to the brand?"
        message="They are emailed your note and can edit and send it again."
        confirmLabel="Send back"
        isPending={busy === 'return'}
        onConfirm={sendBack}
        onCancel={() => setReturnOpen(false)}
      >
        <textarea
          className={`${styles.textarea} u-mb-4`}
          rows={4}
          value={returnNote}
          onChange={(e) => setReturnNote(e.target.value)}
          placeholder="What the brand needs to clear up, e.g. Which sizes can you send?"
          aria-label="Your questions for the brand"
        />
      </ConfirmDialog>

      {/* Deleting the whole brief is kept apart from the steps above, so it
          never reads as one of them. */}
      <div className={styles.card}>
        <p className={styles.cardTitle}>Brief actions</p>
        <div className={styles.ctaBar}>
          <Button variant="danger" disabled={isPending} onClick={() => setDeleteConfirmOpen(true)}>
            {isDeleting ? 'Deleting' : 'Delete brief'}
          </Button>

          <ConfirmDialog
            open={deleteConfirmOpen}
            title="Delete this brief?"
            message={`“${title}” and everything on it is removed. This can’t be undone.`}
            confirmLabel="Delete brief"
            danger
            isPending={isDeleting}
            onConfirm={remove}
            onCancel={() => setDeleteConfirmOpen(false)}
          />
        </div>
      </div>
    </div>
  );
}
