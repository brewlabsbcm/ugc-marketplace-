'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import {
  createBrief,
  updateBrief,
  deleteBrief,
  duplicateBrief,
  shareBriefWithBrand,
  reviewBrandBrief,
  type BriefFormInput,
} from '@/app/actions/brief';
import type { Category, BriefOrigin, BriefReviewStatus, ContentFormat, SocialPlatform } from '@/lib/types';
import { CONTENT_FORMATS, CONTENT_FORMAT_LABELS } from '@/lib/schemas/brief';
import { SOCIAL_PLATFORMS } from '@/lib/schemas/creator';
import { PLATFORM_LABELS } from '@/lib/options';
import { ROUTES } from '@/lib/routes';
import { formatDate } from '@/lib/utils';
import styles from './admin.module.css';

/** Just the brief's own fields — title, message, eligibility, deliverables,
 *  format/platform. Who's shortlisted and the per-creator communication
 *  actions (MOU, shipping, script, etc.) live in their own "Actions" tab
 *  now (see BriefActions.tsx) — two separate concerns, two separate
 *  components, each with its own save action. */
export default function BriefForm({
  mode,
  brandId,
  briefId,
  initialValues,
  categories,
  sharedAt,
  origin,
  reviewStatus,
}: {
  mode: 'create' | 'edit';
  brandId: string;
  briefId?: string;
  initialValues?: {
    title: string;
    message: string;
    openForApplications?: boolean;
    deliverables?: string | null;
    estimatedPay?: string | null;
    contentFormat?: ContentFormat[] | null;
    deadline?: string | null;
    requiredPlatform?: SocialPlatform[] | null;
    targetCategoryIds?: string[];
  };
  categories: Category[];
  sharedAt?: string | null;
  origin?: BriefOrigin;
  reviewStatus?: BriefReviewStatus;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [message, setMessage] = useState(initialValues?.message ?? '');
  const [openForApplications, setOpenForApplications] = useState(initialValues?.openForApplications ?? false);
  const [deliverables, setDeliverables] = useState(initialValues?.deliverables ?? '');
  const [estimatedPay, setEstimatedPay] = useState(initialValues?.estimatedPay ?? '');
  const [contentFormats, setContentFormats] = useState<Set<ContentFormat>>(new Set(initialValues?.contentFormat ?? []));
  const [deadline, setDeadline] = useState(initialValues?.deadline ?? '');
  const [requiredPlatforms, setRequiredPlatforms] = useState<Set<SocialPlatform>>(
    new Set(initialValues?.requiredPlatform ?? [])
  );
  const [targetCategoryIds, setTargetCategoryIds] = useState<Set<string>>(
    new Set(initialValues?.targetCategoryIds ?? [])
  );
  const [openToAllCategories, setOpenToAllCategories] = useState((initialValues?.targetCategoryIds ?? []).length === 0);
  const [localReviewStatus, setLocalReviewStatus] = useState(reviewStatus);
  const [isReviewingBrief, startReviewingBrief] = useTransition();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isSaving, startSaving] = useTransition();
  const [isDeleting, startDeleting] = useTransition();
  const [isDuplicating, startDuplicating] = useTransition();
  const [isSharing, startSharing] = useTransition();

  const toggleTargetCategory = (id: string) => {
    setTargetCategoryIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleContentFormat = (format: ContentFormat) => {
    setContentFormats((prev) => {
      const next = new Set(prev);
      if (next.has(format)) next.delete(format);
      else next.add(format);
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

  const save = () => {
    setError('');
    setNotice('');
    const input: BriefFormInput = {
      title,
      message,
      openForApplications,
      deliverables,
      estimatedPay,
      contentFormat: Array.from(contentFormats),
      deadline,
      requiredPlatform: Array.from(requiredPlatforms),
      targetCategoryIds: openToAllCategories ? [] : Array.from(targetCategoryIds),
    };

    startSaving(async () => {
      if (mode === 'create') {
        const result = await createBrief(brandId, input);
        if (!result.ok) setError(result.message);
        else if (result.briefId) router.push(`${ROUTES.admin.brands}/${brandId}/briefs/${result.briefId}`);
        return;
      }

      const result = await updateBrief(briefId!, brandId, input);
      if (!result.ok) setError(result.message);
      else {
        setNotice(result.message);
        router.refresh();
      }
    });
  };

  const reviewBrief = (decision: 'approved' | 'declined') => {
    if (!briefId) return;
    setError('');
    setNotice('');
    startReviewingBrief(async () => {
      const result = await reviewBrandBrief(briefId, brandId, decision);
      if (!result.ok) setError(result.message);
      else {
        setLocalReviewStatus(decision);
        setNotice(result.message);
      }
    });
  };

  const remove = () => {
    if (!briefId) return;
    startDeleting(async () => {
      const result = await deleteBrief(briefId, brandId);
      if (!result.ok) {
        setDeleteConfirmOpen(false);
        setError(result.message);
      } else {
        router.push(`${ROUTES.admin.brands}/${brandId}`);
      }
    });
  };

  const share = () => {
    if (!briefId) return;
    setError('');
    setNotice('');
    startSharing(async () => {
      const result = await shareBriefWithBrand(briefId, brandId);
      if (!result.ok) setError(result.message);
      else {
        setNotice(result.message);
        router.refresh();
      }
    });
  };

  const duplicate = () => {
    if (!briefId) return;
    setError('');
    setNotice('');
    startDuplicating(async () => {
      const result = await duplicateBrief(briefId, brandId);
      if (!result.ok) setError(result.message);
      else if (result.briefId) router.push(`${ROUTES.admin.brands}/${brandId}/briefs/${result.briefId}`);
    });
  };

  const isPending = isSaving || isDeleting || isDuplicating || isSharing;

  return (
    <div>
      {error && <p className={styles.queueError}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk}>{notice}</p>}

      {mode === 'edit' && origin === 'brand' && (
        <div className={styles.card}>
          <div className={styles.sectionHead}>
            <p className={styles.cardTitle} style={{ marginBottom: 0 }}>
              Submitted by this brand
            </p>
            <StatusPill status={localReviewStatus ?? 'pending'} />
          </div>
          {localReviewStatus === 'pending' && (
            <div className={styles.ctaGroup} style={{ marginTop: '1rem' }}>
              <Button variant="secondary" size="small" disabled={isReviewingBrief} onClick={() => reviewBrief('declined')}>
                Decline
              </Button>
              <Button variant="primary" size="small" disabled={isReviewingBrief} onClick={() => reviewBrief('approved')}>
                {isReviewingBrief ? 'Working' : 'Approve'}
              </Button>
            </div>
          )}
        </div>
      )}

      <div className={styles.card}>
        <p className={styles.cardTitle}>Brief details</p>

        <div style={{ marginBottom: '1.4rem' }}>
          <FormField
            label="Brief title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={isPending}
          />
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
          placeholder="A line or two of context for the brand — what this shortlist is for."
        />

        <label className={styles.pickerRow} style={{ marginTop: '1.2rem' }}>
          <input
            type="checkbox"
            checked={openForApplications}
            onChange={(e) => setOpenForApplications(e.target.checked)}
            disabled={isPending}
          />
          <span className={styles.name}>Open for applications</span>
          <span className={styles.muted}>Approved creators can see and apply to this brief from Opportunities.</span>
        </label>

        {openForApplications && (
          <div style={{ marginTop: '1rem' }}>
            <label className={styles.pickerRow}>
              <input
                type="checkbox"
                checked={openToAllCategories}
                onChange={(e) => setOpenToAllCategories(e.target.checked)}
                disabled={isPending}
              />
              <span className={styles.name}>Open to all categories</span>
              <span className={styles.muted}>
                Uncheck to restrict which categories of creator can see and apply to this brief.
              </span>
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
                    No categories selected — pick at least one, or leave &ldquo;Open to all categories&rdquo; checked.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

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

        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginTop: '1.2rem' }}>
          <div style={{ flex: '1 1 200px' }}>
            <FormField
              label="Estimated pay"
              value={estimatedPay}
              onChange={(e) => setEstimatedPay(e.target.value)}
              disabled={isPending}
              placeholder="e.g. ₹15,000 - ₹25,000"
            />
          </div>
          <div style={{ flex: '1 1 200px' }}>
            <FormField
              label="Deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              disabled={isPending}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginTop: '1.2rem' }}>
          <div style={{ flex: '1 1 200px' }}>
            <span className={styles.filterLabel}>Content format</span>
            <div className={styles.pickerList} style={{ marginTop: '0.4rem' }}>
              {CONTENT_FORMATS.map((f) => (
                <label key={f} className={styles.pickerRow}>
                  <input
                    type="checkbox"
                    checked={contentFormats.has(f)}
                    onChange={() => toggleContentFormat(f)}
                    disabled={isPending}
                  />
                  <span className={styles.name}>{CONTENT_FORMAT_LABELS[f]}</span>
                </label>
              ))}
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

        {mode === 'edit' && sharedAt && (
          <p className={styles.muted} style={{ marginTop: '1.4rem' }}>
            Shared with brand on {formatDate(sharedAt)}
          </p>
        )}

        <div className={styles.ctaBar} style={{ marginTop: mode === 'edit' && sharedAt ? '0.8rem' : '1.4rem' }}>
          <div className={styles.ctaGroup}>
            <Button variant="primary" disabled={isPending} onClick={save}>
              {mode === 'create' ? (isSaving ? 'Creating' : 'Create brief') : isSaving ? 'Saving' : 'Save changes'}
            </Button>
            <Button variant="ghost" href={`${ROUTES.admin.brands}/${brandId}`}>
              Back to brand
            </Button>
          </div>
        </div>
      </div>

      {/* Editing the brief's own fields vs. managing what happens to the
          brief as a whole (share it, clone it, delete it) are different
          kinds of actions — kept in their own card so they don't read as
          one long row of equally-weighted buttons under the form. */}
      {mode === 'edit' && (
        <div className={styles.card}>
          <p className={styles.cardTitle}>Brief actions</p>
          <div className={styles.ctaBar}>
            <div className={styles.ctaGroup}>
              {!sharedAt && (
                <Button variant="secondary" disabled={isPending} onClick={share}>
                  {isSharing ? 'Sharing' : 'Share with brand'}
                </Button>
              )}
              <Button variant="secondary" disabled={isPending} onClick={duplicate}>
                {isDuplicating ? 'Duplicating' : 'Duplicate for a new round'}
              </Button>
            </div>

            <div className={styles.ctaDanger}>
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
      )}
    </div>
  );
}
