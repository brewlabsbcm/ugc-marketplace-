'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import { useConfirm } from '@/components/shared/useConfirm';
import BriefStatusPill from './BriefStatusPill';
import {
  updateBrief,
  deleteBrief,
  returnBriefToBrand,
  type BriefFormInput,
  type BriefSaveIntent,
} from '@/app/actions/brief';
import type { Category, BriefOrigin, BriefReviewStatus, ContentFormat, SocialPlatform } from '@/lib/types';
import { CONTENT_FORMAT_LABELS, parseWholeNumber } from '@/lib/schemas/brief';
import { SOCIAL_PLATFORMS } from '@/lib/schemas/creator';
import { PLATFORM_LABELS } from '@/lib/options';
import { ROUTES } from '@/lib/routes';
import { adminBriefStatus } from '@/lib/nextStep';
import { cx, formatDate, formatINR } from '@/lib/utils';
import styles from './admin.module.css';
import { safeHref } from '@/lib/safeUrl';

/** What the brand asked for when it sent the brief. Shown to admin as
 *  read-only facts, never as inputs: these are the brand's answers. */
export interface BrandAsk {
  creatorsNeeded: number | null;
  videosNeeded: number | null;
  maxBudget: number | null;
  estimatedPay: string | null;
  contentFormat: ContentFormat[] | null;
  productNeeded: boolean;
  productDetails: string | null;
  productUnits: number | null;
  productReturn: boolean;
  referenceLinks: string[];
  referenceFiles: { id: string; name: string }[];
}

type StepState = 'done' | 'current' | 'pending';

/** Review, price, publish: the three things BCN does to a brief, with the
 *  first one not done marked as where it stands. */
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
 * One brief as BCN works on it, top to bottom in the order of the job: what
 * the brand asked for, the brief creators will read, BCN's price, who sees
 * it, then the one button for the next step (Publish to Find work, Close,
 * Reopen). Every button saves the form too, so edits are never lost to a
 * step. Briefs come from brands (or from BCN's New brief page); who's
 * shortlisted and each creator's journey live in the "Actions" tab
 * (BriefActions.tsx).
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
    creatorPay: number | null;
    /** How many videos each creator sends (migration 0050). */
    videosNeeded?: number | null;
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
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialValues.title);
  const [message, setMessage] = useState(initialValues.message);
  const [deliverables, setDeliverables] = useState(initialValues.deliverables ?? '');
  const [deadline, setDeadline] = useState(initialValues.deadline ?? '');
  const [videosNeeded, setVideosNeeded] = useState(
    initialValues.videosNeeded != null ? String(initialValues.videosNeeded) : ''
  );
  const [requiredPlatforms, setRequiredPlatforms] = useState<Set<SocialPlatform>>(
    new Set(initialValues.requiredPlatform ?? [])
  );
  const [targetCategoryIds, setTargetCategoryIds] = useState<Set<string>>(
    new Set(initialValues.targetCategoryIds ?? [])
  );
  const [openToAllCategories, setOpenToAllCategories] = useState((initialValues.targetCategoryIds ?? []).length === 0);
  const [creatorPay, setCreatorPay] = useState(
    initialValues.creatorPay === null ? '' : initialValues.creatorPay.toLocaleString('en-IN')
  );
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnNote, setReturnNote] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [busy, setBusy] = useState<BriefSaveIntent | 'return' | null>(null);
  const [isSaving, startSaving] = useTransition();
  const [isDeleting, startDeleting] = useTransition();

  const status = adminBriefStatus({ origin, review_status: reviewStatus, open_for_applications: openForApplications }, acceptedCount);
  const isRequest = status.key === 'request';
  const isDeclined = status.key === 'declined';
  const pay = parseWholeNumber(creatorPay);
  const savedPay = initialValues.creatorPay;

  const toggleTargetCategory = (id: string) => {
    setTargetCategoryIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleRequiredPlatform = (platform: SocialPlatform) => {
    setRequiredPlatforms((prev) => {
      const next = new Set(prev);
      if (next.has(platform)) next.delete(platform);
      else next.add(platform);
      return next;
    });
  };

  const [confirm, confirmDialog] = useConfirm();

  /** Saving is an edit; the steps reach the brand or creators, so they ask. */
  const ask = (intent: Exclude<BriefSaveIntent, 'save'>) => {
    const payLine = pay !== null ? ` Creators see ${formatINR(pay)} per creator.` : '';
    const options = {
      accept: {
        title: 'Accept this request?',
        message: "The brand is emailed that BCN has accepted their brief. It isn't published to creators yet.",
        confirmLabel: 'Accept and email the brand',
      },
      publish: {
        title: status.key === 'closed' ? 'Reopen in Find work?' : 'Publish to Find work?',
        message:
          (isRequest ? 'This accepts the request and emails the brand. ' : '') +
          (status.key === 'closed'
            ? 'Approved creators can see and apply to it again.'
            : 'Approved creators can see and apply to it in Find work right away.') +
          payLine,
        confirmLabel: status.key === 'closed' ? 'Reopen' : 'Publish',
      },
      close: {
        title: 'Close applications?',
        message: 'It leaves Find work, so no new creator can apply. Creators already on it carry on.',
        confirmLabel: 'Close applications',
        danger: true,
      },
    }[intent];
    confirm(options, () => run(intent));
  };

  const run = (intent: BriefSaveIntent) => {
    setError('');
    setNotice('');
    if (creatorPay.trim() && pay === null) {
      setError('Creator pay: use numbers only, e.g. 8,000.');
      return;
    }
    const input: BriefFormInput = {
      title,
      message,
      creatorPay: pay,
      deliverables,
      deadline,
      videosNeeded: parseWholeNumber(videosNeeded),
      requiredPlatform: Array.from(requiredPlatforms),
      targetCategoryIds: openToAllCategories ? [] : Array.from(targetCategoryIds),
    };

    setBusy(intent);
    startSaving(async () => {
      const result = await updateBrief(briefId, brandId, input, intent);
      setBusy(null);
      if (!result.ok) setError(result.message);
      else {
        setNotice(result.message);
        router.refresh();
      }
    });
  };

  const sendBack = () => {
    setError('');
    setNotice('');
    setBusy('return');
    startSaving(async () => {
      const result = await returnBriefToBrand(briefId, brandId, returnNote);
      setBusy(null);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setReturnOpen(false);
      setReturnNote('');
      router.push(ROUTES.admin.briefRequests);
      router.refresh();
    });
  };

  const remove = () => {
    startDeleting(async () => {
      const result = await deleteBrief(briefId, brandId);
      if (!result.ok) {
        setDeleteConfirmOpen(false);
        setError(result.message);
      } else {
        router.push(ROUTES.admin.briefs);
      }
    });
  };

  const isPending = isSaving || isDeleting;

  // In order: the first step not done is the current one, and nothing
  // after it shows as done yet.
  const stepDone = [!isRequest, savedPay !== null, status.key === 'published' || status.key === 'closed'];
  const firstOpen = stepDone.indexOf(false);
  const stepLabels = [
    origin === 'brand' ? 'Review the request' : 'Brief created',
    'Edit and set creator pay',
    status.key === 'closed' ? 'Published, now closed' : 'Publish to Find work',
  ];
  const steps: { label: string; state: StepState }[] = stepLabels.map((label, i) => ({
    label,
    state: firstOpen === -1 || i < firstOpen ? 'done' : i === firstOpen ? 'current' : 'pending',
  }));

  const askFacts: [string, string][] = [];
  if (brandAsk.creatorsNeeded !== null) askFacts.push(['Creators', String(brandAsk.creatorsNeeded)]);
  if (brandAsk.videosNeeded !== null) askFacts.push(['Videos per creator', String(brandAsk.videosNeeded)]);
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

  const brandPriceFacts: [string, string][] = [];
  if (brandAsk.estimatedPay) brandPriceFacts.push(['Pay per creator', brandAsk.estimatedPay]);
  if (brandAsk.maxBudget !== null) brandPriceFacts.push(['Max budget', formatINR(brandAsk.maxBudget)]);

  // "5 creators × ₹8,000 = ₹40,000 · leaves ₹1,10,000 of the ₹1,50,000 budget"
  const creatorsForTotal = brandAsk.creatorsNeeded ?? (acceptedCount > 0 ? acceptedCount : null);
  const total = pay !== null && creatorsForTotal !== null ? pay * creatorsForTotal : null;
  const margin = total !== null && brandAsk.maxBudget !== null ? brandAsk.maxBudget - total : null;

  const publishBlocked = pay === null;

  return (
    <div>
      {error && <p className={styles.queueError}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk}>{notice}</p>}

      <div className={styles.card}>
        <div className={styles.sectionHead}>
          <p className={styles.cardTitle} style={{ marginBottom: 0 }}>
            {origin === 'brand' ? `Request from the brand · ${formatDate(createdAt)}` : `Created by BCN · ${formatDate(createdAt)}`}
          </p>
          <BriefStatusPill
            brief={{ origin, review_status: reviewStatus, open_for_applications: openForApplications }}
            acceptedCount={acceptedCount}
          />
        </div>

        {returned ? (
          <div className={styles.warningBox} style={{ marginTop: '0.8rem', display: 'block' }}>
            <strong>With the brand since {formatDate(returned.at)}.</strong> You sent it back with: &ldquo;{returned.note}&rdquo;.
            When they update it and send it again, it comes back to Briefs → Requests.
          </div>
        ) : isDeclined ? (
          <p className={styles.muted} style={{ marginTop: '0.8rem' }}>
            You declined this request and the brand was told. It stays here for the record.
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
                    {link.replace(/^https?:\/\//, '')} ↗
                  </a>
                ))}
                {brandAsk.referenceFiles.map((f) => (
                  <a key={f.id} href={`/api/brief-references/${f.id}`} target="_blank" rel="noreferrer" className={styles.applicantLink}>
                    {f.name} ↗
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className={styles.card}>
        <p className={styles.cardTitle}>The brief</p>
        <p className={styles.muted} style={{ marginTop: '-0.4rem', marginBottom: '1.2rem' }}>
          Creators read this in Find work. Tidy the brand&rsquo;s wording here before publishing.
        </p>

        <div style={{ marginBottom: '1.4rem' }}>
          <FormField label="Brief title" value={title} onChange={(e) => setTitle(e.target.value)} disabled={isPending} />
        </div>

        <label className={styles.filterLabel} htmlFor="brief-message">
          Message
        </label>
        <textarea
          id="brief-message"
          className={styles.textarea}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={isPending}
          rows={5}
          placeholder="What the brand needs, in a few lines a creator can act on."
        />

        <label className={styles.filterLabel} htmlFor="brief-deliverables" style={{ marginTop: '1.2rem', display: 'block' }}>
          Deliverables
        </label>
        <textarea
          id="brief-deliverables"
          className={styles.textarea}
          value={deliverables}
          onChange={(e) => setDeliverables(e.target.value)}
          disabled={isPending}
          rows={2}
          placeholder="e.g. 2 Instagram Reels + 1 Story"
        />

        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginTop: '1.2rem' }}>
          <div style={{ flex: '1 1 200px' }}>
            <FormField
              label="Deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              disabled={isPending}
            />
            <div style={{ marginTop: '1rem' }}>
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
              <p className={styles.muted} style={{ marginTop: '0.4rem', fontSize: '12px' }}>
                Every creator on the brief gets this many video boxes (Video 1, Video 2…). Changing it updates them all;
                videos already sent are kept.
              </p>
            </div>
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <span className={styles.filterLabel}>Required platform</span>
            <div className={styles.pickerList} style={{ marginTop: '0.4rem' }}>
              {SOCIAL_PLATFORMS.map((p) => (
                <label key={p} className={styles.pickerRow}>
                  <input
                    type="checkbox"
                    checked={requiredPlatforms.has(p)}
                    onChange={() => toggleRequiredPlatform(p)}
                    disabled={isPending}
                  />
                  <span className={styles.name}>{PLATFORM_LABELS[p]}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.card}>
        <p className={styles.cardTitle}>Pricing</p>
        <div className={styles.priceGrid}>
          <div className={styles.priceSide}>
            <p className={styles.filterLabel}>The brand&rsquo;s price</p>
            {brandPriceFacts.length > 0 ? (
              <Facts facts={brandPriceFacts} />
            ) : (
              <p className={styles.muted} style={{ marginTop: '0.5rem' }}>
                {origin === 'brand' ? 'The brand did not give a price.' : 'BCN created this brief, so there is no brand price.'}
              </p>
            )}
            <p className={styles.muted} style={{ marginTop: '0.8rem' }}>
              What the brand offered. Creators never see it.
            </p>
          </div>

          <div className={cx(styles.priceSide, styles.priceOurs)}>
            <FormField
              label="Creator pay (₹ per creator)"
              inputMode="numeric"
              value={creatorPay}
              onChange={(e) => setCreatorPay(e.target.value)}
              disabled={isPending}
              placeholder="e.g. 8,000"
            />
            <p className={styles.muted} style={{ marginTop: '0.6rem' }}>
              BCN&rsquo;s price. The only one creators see, in Find work. The brand never sees it.
            </p>
            {total !== null && (
              <p className={styles.priceSummary}>
                {creatorsForTotal} creator{creatorsForTotal === 1 ? '' : 's'} × {formatINR(pay!)} ={' '}
                <strong>{formatINR(total)}</strong>
                {margin !== null &&
                  (margin < 0 ? (
                    <>
                      {' '}
                      · <strong className={styles.priceOver}>{formatINR(-margin)} over</strong> the{' '}
                      {formatINR(brandAsk.maxBudget!)} budget
                    </>
                  ) : (
                    <>
                      {' '}
                      · leaves <strong>{formatINR(margin)}</strong> of the {formatINR(brandAsk.maxBudget!)} budget
                    </>
                  ))}
              </p>
            )}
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
          <span className={styles.muted}>Untick to show it only to creators in some categories.</span>
        </label>

        {!openToAllCategories && (
          <div className={styles.pickerList} style={{ marginTop: '0.6rem' }}>
            {categories.length === 0 && <p className={styles.muted}>No categories configured.</p>}
            {categories.map((c) => (
              <label key={c.id} className={styles.pickerRow}>
                <input
                  type="checkbox"
                  checked={targetCategoryIds.has(c.id)}
                  onChange={() => toggleTargetCategory(c.id)}
                  disabled={isPending}
                />
                <span className={styles.name}>{c.label}</span>
              </label>
            ))}
            {targetCategoryIds.size === 0 && (
              <p className={styles.muted} style={{ marginTop: '0.4rem' }}>
                No categories selected — pick at least one, or tick &ldquo;Every approved creator&rdquo;.
              </p>
            )}
          </div>
        )}
      </div>

      {/* The next step for this brief, saving the form with it. */}
      {!returned && (
      <div className={cx(styles.card, styles.actionBar)}>
        <p className={styles.muted}>
          {isDeclined
            ? 'Declined. You can still keep notes on it here.'
            : status.key === 'published'
              ? 'Live in Find work. Saving updates what creators see.'
              : status.key === 'closed'
                ? 'Closed to new applications. Creators already on it carry on.'
                : publishBlocked
                  ? 'Set the creator pay to publish.'
                  : isRequest
                    ? 'Publishing accepts the request, tells the brand, and puts it in Find work.'
                    : 'Ready to publish to Find work.'}
        </p>

        <div className={styles.ctaGroup}>
          {isRequest && (
            <Button variant="secondary" size="small" disabled={isPending} onClick={() => setReturnOpen(true)}>
              Send back to brand
            </Button>
          )}
          {isRequest && (
            <Button variant="ghost" size="small" disabled={isPending} onClick={() => ask('accept')}>
              {busy === 'accept' ? 'Accepting' : 'Accept, publish later'}
            </Button>
          )}
          <Button variant="secondary" size="small" disabled={isPending} onClick={() => run('save')}>
            {busy === 'save' ? 'Saving' : isRequest ? 'Save draft' : 'Save changes'}
          </Button>
          {status.key === 'published' && (
            <Button variant="secondary" size="small" disabled={isPending} onClick={() => ask('close')}>
              {busy === 'close' ? 'Closing' : 'Close applications'}
            </Button>
          )}
          {!isDeclined && status.key !== 'published' && (
            <Button variant="primary" size="small" disabled={isPending || publishBlocked} onClick={() => ask('publish')}>
              {busy === 'publish' ? 'Publishing' : status.key === 'closed' ? 'Reopen in Find work' : 'Publish to Find work'}
            </Button>
          )}
        </div>
      </div>

      )}

      {confirmDialog}

      <ConfirmDialog
        open={returnOpen}
        title="Send this request back to the brand?"
        message="It goes back to their drafts with your note, and they're emailed. The note also goes on the brief's messages so they can reply. When they send it again, it comes back to Requests."
        confirmLabel="Send back"
        isPending={busy === 'return'}
        onConfirm={sendBack}
        onCancel={() => setReturnOpen(false)}
      >
        <textarea
          className={styles.textarea}
          rows={4}
          value={returnNote}
          onChange={(e) => setReturnNote(e.target.value)}
          placeholder="What the brand needs to clear up, e.g. Which sizes can you send? Is ₹40,000 the budget for all 10 videos?"
          aria-label="Your questions for the brand"
          style={{ marginBottom: '1rem' }}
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
            message={`Delete "${title}"? This removes its whole shortlist. This can't be undone.`}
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
