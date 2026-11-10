'use client';

import { useState, useTransition } from 'react';
import { X } from 'lucide-react';
import FormField from '@/components/shared/FormField';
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
}: {
  existing?: BrandBriefDraft;
  onCancel: () => void;
  /** With the brief's id (and, in admin, the brand picked), once saved. */
  onDone: (briefId?: string, brandId?: string) => void;
  admin?: { brands: { id: string; name: string }[]; initialBrandId?: string };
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

  const toggle = <T,>(set: Set<T>, value: T, update: (s: Set<T>) => void) => {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    update(next);
  };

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
      const result = admin
        ? await createBrief({ brandId, ...input() })
        : existing
          ? await saveBrandBrief(existing.id, input(), send)
          : await submitBriefAsBrand(input(), send);
      if (!result.ok || !result.briefId) {
        setError(result.message);
        return;
      }
      for (const file of newFiles) {
        const data = new FormData();
        data.set('briefId', result.briefId);
        data.set('file', file);
        const uploaded = admin ? await uploadBriefReferenceAsAdmin(data) : await uploadBriefReference(data);
        if (!uploaded.ok) {
          setError(`Brief saved, but ${uploaded.message}`);
          return;
        }
      }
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
            message: `It goes straight to Briefs → Active, and ${brandName} can see it in their portal. Nothing is published to creators until you do it from the brief.`,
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
          const result = await deleteBrandDraft(existing.id);
          if (!result.ok) setError(result.message);
          else onDone();
        })
    );

  const removeSavedFile = (fileId: string) =>
    startTransition(async () => {
      const result = await removeBriefReference(fileId);
      if (!result.ok) setError(result.message);
      else setSavedFiles((prev) => prev.filter((f) => f.id !== fileId));
    });

  const fileCount = savedFiles.length + newFiles.length;

  return (
    <div className={styles.editBrief} style={{ marginBottom: '1.4rem' }}>
      {existing?.returnNote && (
        <div className={styles.returnNote}>
          <strong>BCN sent this back with a few questions:</strong>
          <p>{existing.returnNote}</p>
          <span>Update the brief below, then send it to BCN again.</span>
        </div>
      )}
      {admin && (
        <div className={styles.selectField} style={{ marginBottom: '1rem' }}>
          <label className={styles.selectLabel} htmlFor="new-brief-brand">
            Brand
          </label>
          <select
            id="new-brief-brand"
            className={styles.select}
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            disabled={isPending}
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
      <div style={{ marginBottom: '1rem' }}>
        <FormField
          label="Brief title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={isPending}
          placeholder="e.g. Winter launch — 3 UGC videos"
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
        </div>
        {Number(creatorsNeeded) > 0 && Number(videosNeeded) > 0 && (
          <p className={styles.meta} style={{ marginBottom: '1rem' }}>
            {Number(creatorsNeeded) * Number(videosNeeded)} videos in total ({creatorsNeeded} creators × {videosNeeded} each)
          </p>
        )}

        <span className={styles.filterLabel}>Preferred content format</span>
        <div className={styles.checkboxList} style={{ marginTop: '0.5rem' }}>
          {CONTENT_FORMATS.map((f) => (
            <label key={f} className={styles.checkboxRow}>
              <input type="checkbox" checked={contentFormats.has(f)} onChange={() => toggle(contentFormats, f, setContentFormats)} />
              {CONTENT_FORMAT_LABELS[f]}
            </label>
          ))}
        </div>

        <span className={styles.filterLabel} style={{ marginTop: '1rem', display: 'block' }}>
          Required platform
        </span>
        <div className={styles.checkboxList} style={{ marginTop: '0.5rem' }}>
          {SOCIAL_PLATFORMS.map((p) => (
            <label key={p} className={styles.checkboxRow}>
              <input type="checkbox" checked={requiredPlatforms.has(p)} onChange={() => toggle(requiredPlatforms, p, setRequiredPlatforms)} />
              {PLATFORM_LABELS[p]}
            </label>
          ))}
        </div>

        <label className={styles.filterLabel} htmlFor="new-brief-deliverables" style={{ marginTop: '1rem', display: 'block' }}>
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
            <div className={styles.formGrid} style={{ marginTop: '0.8rem' }}>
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
            <label className={styles.filterLabel} htmlFor="new-brief-product" style={{ marginTop: '0.8rem', display: 'block' }}>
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
            <label className={styles.checkboxRow} style={{ marginTop: '0.6rem' }}>
              <input type="checkbox" checked={productReturn} onChange={(e) => setProductReturn(e.target.checked)} />
              Creators send the product back after the shoot
            </label>
          </>
        )}
      </fieldset>

      <fieldset className={styles.formGroup} disabled={isPending}>
        <legend className={styles.formGroupTitle}>References (optional)</legend>
        <p className={styles.meta} style={{ marginBottom: '0.6rem' }}>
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
          <ul className={styles.refList} style={{ marginTop: '0.8rem' }}>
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

      <div style={{ maxWidth: '240px', marginTop: '1rem' }}>
        <FormField label="Deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} disabled={isPending} />
      </div>

      {error && <p className={styles.authNoteError}>{error}</p>}

      <p className={styles.meta} style={{ marginTop: '1rem' }}>
        {admin
          ? 'Only the brand and title are required. The brand sees it in their portal once it is created.'
          : isDraft
          ? 'Only the title is required. Save a draft as often as you like; BCN sees it only once you send it. You can still change it until BCN accepts it.'
          : 'BCN has this brief and is reviewing it. Your changes go to them straight away.'}
      </p>

      <div className={styles.actions} style={{ marginTop: '1rem' }}>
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
