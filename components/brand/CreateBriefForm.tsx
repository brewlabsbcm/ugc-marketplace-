'use client';

import { todayIST } from '@/lib/dates';
import { useState, useTransition } from 'react';
import { X } from 'lucide-react';
import FormField from '@/components/shared/FormField';
import MultiSelect from '@/components/shared/MultiSelect';
import { toast } from '@/lib/toast';
import { useDraft } from '@/lib/useDraft';
import { useUnsavedChanges } from '@/lib/useUnsavedChanges';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import {
  submitBriefAsBrand,
  saveBrandBrief,
  deleteBrandDraft,
  uploadBriefReference,
  removeBriefReference,
  type BrandBriefCreateInput,
} from '@/app/actions/brand-portal';
import { createBrief, uploadBriefReferenceAsAdmin } from '@/app/actions/brief';
import { CONTENT_FORMATS, CONTENT_FORMAT_LABELS, PAY_PER_CREATOR_OPTIONS, parseWholeNumber } from '@/lib/schemas/brief';
import { SOCIAL_PLATFORMS } from '@/lib/schemas/creator';
import { PLATFORM_LABELS } from '@/lib/options';
import type { ContentFormat, SocialPlatform } from '@/lib/types';
import styles from './brand.module.css';
import { safeHref } from '@/lib/safeUrl';

const MAX_LINKS = 5;
const MAX_FILES = 5;

export interface BrandBriefDraft {
  id: string;
  reviewStatus: 'draft' | 'pending';
  /** BCN sent it back with questions before accepting it (migration 0049). */
  returnNote?: string | null;
  returnedAt?: string | null;
  title: string;
  message: string;
  deliverables: string | null;
  creatorsNeeded: number | null;
  videosNeeded: number | null;
  maxBudget: number | null;
  estimatedPay: string | null;
  contentFormat: ContentFormat[] | null;
  deadline: string | null;
  requiredPlatform: SocialPlatform[] | null;
  productNeeded: boolean;
  productDetails: string | null;
  productUnits: number | null;
  productReturn: boolean;
  referenceLinks: string[];
  files: { id: string; name: string }[];
}

const num = (n: number | null) => (n === null ? '' : n.toLocaleString('en-IN'));
/** "brand.com/x" is fine to type; it's saved as https://brand.com/x. */
const withScheme = (link: string) => (/^https?:\/\//i.test(link) ? link : `https://${link}`);

/**
 * A brand's brief: write it, save it as a draft as often as you like, and
 * send it to BCN when it's ready. The same form edits a draft, or a brief
 * BCN hasn't accepted yet. Product and references are optional.
 * RLS and the guard trigger (migrations 0026/0043) are the real boundary:
 * a brand can only save its own brief as a draft or pending, and can't
 * change what it asked for once BCN has accepted it.
 *
 * BCN's Briefs → New brief uses this same form (`admin`), so a brief BCN
 * starts asks for exactly what a brand's does: a brand to pick first, and
 * one Create button instead of draft and send.
 */
export default function CreateBriefForm({
  existing,
  onCancel,
  onDone,
  admin,
  campaignId,
}: {
  existing?: BrandBriefDraft;
  /** Brand side: add the new brief to this campaign of the brand's. */
  campaignId?: string;
  onCancel: () => void;
  /** With the brief's id (and, in admin, the brand picked), once saved. */
  onDone: (briefId?: string, brandId?: string) => void;
  /** In admin: the brands to pick from; with campaignId, the brief goes into that campaign and its brand is fixed. */
  admin?: { brands: { id: string; name: string }[]; initialBrandId?: string; campaignId?: string };
}) {
  const [brandId, setBrandId] = useState(admin?.initialBrandId ?? '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [message, setMessage] = useState(existing?.message ?? '');
  const [deliverables, setDeliverables] = useState(existing?.deliverables ?? '');
  const [creatorsNeeded, setCreatorsNeeded] = useState(num(existing?.creatorsNeeded ?? null));
  const [videosNeeded, setVideosNeeded] = useState(num(existing?.videosNeeded ?? null));
  const [maxBudget, setMaxBudget] = useState(num(existing?.maxBudget ?? null));
  const [estimatedPay, setEstimatedPay] = useState(existing?.estimatedPay ?? '');
  const [contentFormats, setContentFormats] = useState<Set<ContentFormat>>(new Set(existing?.contentFormat ?? []));
  const [deadline, setDeadline] = useState(existing?.deadline ?? '');
  const [requiredPlatforms, setRequiredPlatforms] = useState<Set<SocialPlatform>>(new Set(existing?.requiredPlatform ?? []));
  const [productNeeded, setProductNeeded] = useState(existing?.productNeeded ?? false);
  const [productDetails, setProductDetails] = useState(existing?.productDetails ?? '');
  const [productUnits, setProductUnits] = useState(num(existing?.productUnits ?? null));
  const [productReturn, setProductReturn] = useState(existing?.productReturn ?? false);
  const [links, setLinks] = useState<string[]>(existing?.referenceLinks ?? []);
  const [linkDraft, setLinkDraft] = useState('');
  const [savedFiles, setSavedFiles] = useState(existing?.files ?? []);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const isDraft = !existing || existing.reviewStatus === 'draft';

  // What's typed is kept on this device until it's saved, so a reload or a
  // dropped connection doesn't lose a half-written brief. (Files can't be
  // kept this way; they're attached again after a reload.)
  const draftValues = {
    brandId, title, message, deliverables, creatorsNeeded, videosNeeded, maxBudget, estimatedPay,
    contentFormats: Array.from(contentFormats), deadline, requiredPlatforms: Array.from(requiredPlatforms),
    productNeeded, productDetails, productUnits, productReturn, links,
  };
  const clearDraft = useDraft(
    admin ? 'admin-brief-new' : existing ? `brief-${existing.id}` : 'brand-brief-new',
    draftValues,
    (d) => {
      if (!d) return;
      if (admin && d.brandId) setBrandId(d.brandId);
      setTitle(d.title ?? '');
      setMessage(d.message ?? '');
      setDeliverables(d.deliverables ?? '');
      setCreatorsNeeded(d.creatorsNeeded ?? '');
      setVideosNeeded(d.videosNeeded ?? '');
      setMaxBudget(d.maxBudget ?? '');
      setEstimatedPay(d.estimatedPay ?? '');
      setContentFormats(new Set(d.contentFormats ?? []));
      setDeadline(d.deadline ?? '');
      setRequiredPlatforms(new Set(d.requiredPlatforms ?? []));
      setProductNeeded(Boolean(d.productNeeded));
      setProductDetails(d.productDetails ?? '');
      setProductUnits(d.productUnits ?? '');
      setProductReturn(Boolean(d.productReturn));
      setLinks(d.links ?? []);
    }
  );
  const dirty = title.trim() !== (existing?.title ?? '') || message.trim() !== (existing?.message ?? '');
  useUnsavedChanges(dirty && !isPending);

  const addLink = () => {
    const link = linkDraft.trim();
    if (!link || links.length >= MAX_LINKS) return;
    setLinks([...links, withScheme(link)]);
    setLinkDraft('');
  };

  const input = (): BrandBriefCreateInput => ({
    title,
    message,
    deliverables,
    creatorsNeeded: parseWholeNumber(creatorsNeeded),
    videosNeeded: parseWholeNumber(videosNeeded),
    maxBudget: parseWholeNumber(maxBudget),
    estimatedPay,
    contentFormat: Array.from(contentFormats),
    deadline,
    requiredPlatform: Array.from(requiredPlatforms),
    productNeeded,
    productDetails,
    productUnits: parseWholeNumber(productUnits),
    productReturn,
    // A link typed but not added yet still counts.
    referenceLinks: linkDraft.trim() && links.length < MAX_LINKS ? [...links, withScheme(linkDraft.trim())] : links,
  });

  const save = (send: boolean) => {
    setError('');
    startTransition(async () => {
      let result;
      try {
        result = admin
          ? await createBrief({ brandId, campaignId: admin.campaignId, ...input() })
          : existing
            ? await saveBrandBrief(existing.id, input(), send)
            : await submitBriefAsBrand(input(), send, campaignId);
      } catch {
        setError('We couldn’t reach the server. Your brief is still here; check your connection and try again.');
        toast.failed();
        return;
      }
      if (!result.ok || !result.briefId) {
        setError(result.message);
        toast.error('Your brief wasn’t saved', result.message);
        return;
      }
      clearDraft();
      for (const file of newFiles) {
        const data = new FormData();
        data.set('briefId', result.briefId);
        data.set('file', file);
        const uploaded = admin ? await uploadBriefReferenceAsAdmin(data) : await uploadBriefReference(data);
        if (!uploaded.ok) {
          setError(`Your brief is saved, but a file didn’t attach: ${uploaded.message}`);
          toast.warning('Brief saved, one file didn’t attach', uploaded.message);
          return;
        }
      }
      toast.success(admin ? 'Brief created' : send ? 'Brief sent to BCN' : 'Draft saved');
      onDone(result.briefId, brandId || undefined);
    });
  };

  const brandName = admin?.brands.find((b) => b.id === brandId)?.name;
  const askCreate = () =>
    !brandId || title.trim().length < 2
      ? save(true) // shows what's missing without asking
      : confirm(
          {
            title: `Create "${title.trim()}" for ${brandName}?`,
            message: `It goes straight to Briefs, Active, and ${brandName} can see it in their portal. Nothing is published to creators until you do it from the brief.`,
            confirmLabel: 'Create brief',
          },
          () => save(true)
        );

  const askSend = () =>
    title.trim().length < 2
      ? save(true) // shows "Title is required." without asking
      : confirm(
          {
            title: `Send "${title.trim()}" to BCN?`,
            message:
              'BCN reviews it and you get an email confirming they have it. You can still change it until BCN accepts it.',
            confirmLabel: 'Send to BCN',
          },
          () => save(true)
        );

  const askDelete = () =>
    existing &&
    confirm(
      {
        title: 'Delete this draft?',
        message: "It's gone for good. BCN never saw it.",
        confirmLabel: 'Delete draft',
        danger: true,
      },
      () =>
        startTransition(async () => {
          const result = await toast.action(() => deleteBrandDraft(existing.id), 'Draft deleted');
          if (result?.ok) {
            clearDraft();
            onDone();
          }
        })
    );

  const removeSavedFile = (fileId: string) =>
    startTransition(async () => {
      const result = await toast.action(() => removeBriefReference(fileId), 'File removed');
      if (result?.ok) setSavedFiles((prev) => prev.filter((f) => f.id !== fileId));
    });

  const fileCount = savedFiles.length + newFiles.length;

  return (
    <div className={`${styles.editBrief} u-mb-5`}>
      {existing?.returnNote && (
        <div className={styles.returnNote}>
          <strong>BCN sent this back with a few questions:</strong>
          <p>{existing.returnNote}</p>
          <span>Update the brief below, then send it to BCN again.</span>
        </div>
      )}
      {admin && (
        <div className={`${styles.selectField} u-mb-4`}>
          <label className={styles.selectLabel} htmlFor="new-brief-brand">
            Brand
          </label>
          <select
            id="new-brief-brand"
            className={styles.select}
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            disabled={isPending || Boolean(admin.campaignId)}
          >
            <option value="">Pick the brand</option>
            {admin.brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="u-mb-4">
        <FormField
          label="Brief title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={isPending}
          placeholder="e.g. Winter launch, 3 UGC videos"
        />
      </div>

      <label className={styles.filterLabel} htmlFor="new-brief-message">
        What do you need?
      </label>
      <textarea
        id="new-brief-message"
        className={styles.textarea}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        disabled={isPending}
        rows={4}
        placeholder="Objectives, creator requirements, anything BCN should know before matching creators."
      />

      <fieldset className={styles.formGroup} disabled={isPending}>
        <legend className={styles.formGroupTitle}>Deliverables</legend>

        <div className={styles.formGrid}>
          <FormField
            label="Number of creators"
            type="number"
            inputMode="numeric"
            min={1}
            value={creatorsNeeded}
            onChange={(e) => setCreatorsNeeded(e.target.value)}
            placeholder="e.g. 5"
          />
          <FormField
            label="Videos per creator"
            type="number"
            inputMode="numeric"
            min={1}
            value={videosNeeded}
            onChange={(e) => setVideosNeeded(e.target.value)}
            placeholder="e.g. 2"
          />
          <FormField
            label="Max budget (₹)"
            inputMode="numeric"
            value={maxBudget}
            onChange={(e) => setMaxBudget(e.target.value)}
            placeholder="e.g. 1,50,000"
          />
          {/* What a creator is paid is between BCN and the creator: only BCN sets it. */}
          {admin && (
            <div className={styles.selectField}>
              <label className={styles.selectLabel} htmlFor="new-brief-pay">
                Estimated pay per creator
              </label>
              <select id="new-brief-pay" className={styles.select} value={estimatedPay} onChange={(e) => setEstimatedPay(e.target.value)}>
                <option value="">Not sure yet</option>
                {PAY_PER_CREATOR_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        {Number(creatorsNeeded) > 0 && Number(videosNeeded) > 0 && (
          <p className={`${styles.meta} u-mb-4`}>
            {Number(creatorsNeeded) * Number(videosNeeded)} videos in total ({creatorsNeeded} creators × {videosNeeded} each)
          </p>
        )}

        <div className={styles.formPair}>
          <MultiSelect
            label="Content formats"
            placeholder="Any format"
            options={CONTENT_FORMATS.map((f) => ({ value: f, label: CONTENT_FORMAT_LABELS[f] }))}
            value={Array.from(contentFormats)}
            onChange={(next) => setContentFormats(new Set(next as ContentFormat[]))}
          />
          <MultiSelect
            label="Platforms it’s for"
            placeholder="Any platform"
            options={SOCIAL_PLATFORMS.map((p) => ({ value: p, label: PLATFORM_LABELS[p] }))}
            value={Array.from(requiredPlatforms)}
            onChange={(next) => setRequiredPlatforms(new Set(next as SocialPlatform[]))}
          />
        </div>

        <label className={`${styles.filterLabel} u-mt-4 u-block`} htmlFor="new-brief-deliverables">
          Anything else about the deliverables
        </label>
        <textarea
          id="new-brief-deliverables"
          className={styles.textarea}
          value={deliverables}
          onChange={(e) => setDeliverables(e.target.value)}
          rows={2}
          placeholder="e.g. 2 Reels and 1 Story per creator, with a hook in the first 3 seconds"
        />
      </fieldset>

      <fieldset className={styles.formGroup} disabled={isPending}>
        <legend className={styles.formGroupTitle}>Product</legend>
        <label className={styles.checkboxRow}>
          <input type="checkbox" checked={productNeeded} onChange={(e) => setProductNeeded(e.target.checked)} />
          Creators need our product to make the video
        </label>
        {productNeeded && (
          <>
            <div className={`${styles.formGrid} u-mt-3`}>
              <FormField
                label="Units you can send"
                type="number"
                inputMode="numeric"
                min={1}
                value={productUnits}
                onChange={(e) => setProductUnits(e.target.value)}
                placeholder="e.g. 5"
              />
            </div>
            <label className={`${styles.filterLabel} u-mt-3 u-block`} htmlFor="new-brief-product">
              What is the product?
            </label>
            <textarea
              id="new-brief-product"
              className={styles.textarea}
              value={productDetails}
              onChange={(e) => setProductDetails(e.target.value)}
              rows={2}
              placeholder="e.g. Winter moisturiser, 50 ml, one per creator. We ship from Mumbai."
            />
            <label className={`${styles.checkboxRow} u-mt-3`}>
              <input type="checkbox" checked={productReturn} onChange={(e) => setProductReturn(e.target.checked)} />
              Creators send the product back after the shoot
            </label>
          </>
        )}
      </fieldset>

      <fieldset className={styles.formGroup} disabled={isPending}>
        <legend className={styles.formGroupTitle}>References (optional)</legend>
        <p className={`${styles.meta} u-mb-3`}>
          Ads you like, your product page, a mood board, product photos. Up to {MAX_LINKS} links and {MAX_FILES} files.
        </p>

        {links.length > 0 && (
          <ul className={styles.refList}>
            {links.map((link) => (
              <li key={link}>
                <a href={safeHref(link)} target="_blank" rel="noopener noreferrer">
                  {link.replace(/^https?:\/\//, '')}
                </a>
                <button type="button" aria-label={`Remove ${link}`} onClick={() => setLinks(links.filter((l) => l !== link))}>
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {links.length < MAX_LINKS && (
          <div className={styles.refAdd}>
            <input
              className={styles.select}
              value={linkDraft}
              onChange={(e) => setLinkDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addLink();
                }
              }}
              placeholder="Paste a link, e.g. instagram.com/reel/…"
              aria-label="Reference link"
            />
            <Button variant="ghost" size="small" onClick={addLink} disabled={!linkDraft.trim()}>
              Add link
            </Button>
          </div>
        )}

        {fileCount > 0 && (
          <ul className={`${styles.refList} u-mt-3`}>
            {savedFiles.map((f) => (
              <li key={f.id}>
                <a href={`/api/brief-references/${f.id}`} target="_blank" rel="noreferrer">
                  {f.name}
                </a>
                <button type="button" aria-label={`Remove ${f.name}`} onClick={() => removeSavedFile(f.id)}>
                  <X size={14} />
                </button>
              </li>
            ))}
            {newFiles.map((f) => (
              <li key={`${f.name}-${f.size}`}>
                <span>{f.name}</span>
                <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setNewFiles(newFiles.filter((x) => x !== f))}>
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {fileCount < MAX_FILES && (
          <label className={styles.refFile}>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
              multiple
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []).slice(0, MAX_FILES - fileCount);
                setNewFiles([...newFiles, ...picked]);
                e.target.value = '';
              }}
            />
            Attach photos or PDFs (10 MB each)
          </label>
        )}
      </fieldset>

      <div className="u-maxw-xs u-mt-4">
        <FormField label="Deadline" type="date" min={todayIST()} value={deadline} onChange={(e) => setDeadline(e.target.value)} disabled={isPending} />
      </div>

      {error && <p className={styles.authNoteError}>{error}</p>}

      <p className={`${styles.meta} u-mt-4`}>
        {admin
          ? 'Only the brand and title are required. The brand sees it in their portal once it is created.'
          : isDraft
          ? 'Only the title is required. Save a draft as often as you like; BCN sees it only once you send it. You can still change it until BCN accepts it.'
          : 'BCN has this brief and is reviewing it. Your changes go to them straight away.'}
      </p>

      <div className={`${styles.actions} u-mt-4`}>
        {admin ? (
          <Button variant="primary" size="small" disabled={isPending} onClick={askCreate}>
            {isPending ? 'Creating' : 'Create brief'}
          </Button>
        ) : isDraft ? (
          <>
            <Button variant="primary" size="small" disabled={isPending} onClick={askSend}>
              {isPending ? 'Saving' : 'Send to BCN'}
            </Button>
            <Button variant="secondary" size="small" disabled={isPending} onClick={() => save(false)}>
              Save draft
            </Button>
          </>
        ) : (
          <Button variant="primary" size="small" disabled={isPending} onClick={() => save(false)}>
            {isPending ? 'Saving' : 'Save changes'}
          </Button>
        )}
        <Button variant="ghost" size="small" disabled={isPending} onClick={onCancel}>
          Cancel
        </Button>
        {existing?.reviewStatus === 'draft' && (
          <Button variant="ghost" size="small" disabled={isPending} onClick={askDelete}>
            Delete draft
          </Button>
        )}
      </div>
      {confirmDialog}
    </div>
  );
}
