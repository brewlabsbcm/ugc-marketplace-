'use client';

import { todayIST } from '@/lib/dates';
import { useState, useTransition } from 'react';
import { X } from '@/components/ui/icons';
import FormField from '@/components/shared/FormField';
import MultiSelect from '@/components/shared/MultiSelect';
import { toast } from '@/lib/toast';
import { useDraft } from '@/lib/useDraft';
import { useUnsavedChanges } from '@/lib/useUnsavedChanges';
import Button from '@/components/shared/Button';
import { createBrief, uploadBriefReferenceAsAdmin } from '@/app/actions/brief';
import { CONTENT_FORMATS, CONTENT_FORMAT_LABELS, parseWholeNumber } from '@/lib/schemas/brief';
import { SOCIAL_PLATFORMS } from '@/lib/schemas/creator';
import { PLATFORM_LABELS } from '@/lib/options';
import type { ContentFormat, SocialPlatform } from '@/lib/types';
import styles from './brand.module.css';
import { safeHref } from '@/lib/safeUrl';
import { workText } from '@/lib/pieces';
import { formatDate } from '@/lib/utils';

const MAX_LINKS = 5;
const MAX_FILES = 5;

/** "brand.com/x" is fine to type; it's saved as https://brand.com/x. */
const withScheme = (link: string) => (/^https?:\/\//i.test(link) ? link : `https://${link}`);

/**
 * BCN's New brief form. Brands ask for a campaign in one box; BCN writes the
 * brief here. Product and references are optional.
 */
export default function CreateBriefForm({
  onCancel,
  onDone,
  admin,
  campaignDue,
}: {
  /** The campaign's deadline: the brief can't be due after it, and starts from it. */
  campaignDue?: string | null;
  onCancel: () => void;
  /** With the brief's id and its campaign, once saved. */
  onDone: (briefId?: string, brandId?: string, campaignId?: string) => void;
  /** The brands to pick from; with campaignId, the brief goes into that campaign and its brand is fixed. */
  admin: { brands: { id: string; name: string }[]; initialBrandId?: string; campaignId?: string };
}) {
  const [brandId, setBrandId] = useState(admin.initialBrandId ?? '');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [deliverables, setDeliverables] = useState('');
  const [creatorsNeeded, setCreatorsNeeded] = useState('');
  const [videosNeeded, setVideosNeeded] = useState('');
  const [staticsNeeded, setStaticsNeeded] = useState('');
  const [contentFormats, setContentFormats] = useState<Set<ContentFormat>>(new Set());
  const [deadline, setDeadline] = useState(campaignDue ?? '');
  const [requiredPlatforms, setRequiredPlatforms] = useState<Set<SocialPlatform>>(new Set());
  const [productNeeded, setProductNeeded] = useState(false);
  const [productDetails, setProductDetails] = useState('');
  const [productUnits, setProductUnits] = useState('');
  const [productReturn, setProductReturn] = useState(false);
  const [scriptLink, setScriptLink] = useState('');
  const [links, setLinks] = useState<string[]>([]);
  const [linkDraft, setLinkDraft] = useState('');
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  // What's typed is kept on this device until it's saved, so a reload or a
  // dropped connection doesn't lose a half-written brief. (Files can't be
  // kept this way; they're attached again after a reload.)
  const draftValues = {
    brandId, title, message, deliverables, creatorsNeeded, videosNeeded, staticsNeeded,
    contentFormats: Array.from(contentFormats), deadline, requiredPlatforms: Array.from(requiredPlatforms),
    productNeeded, productDetails, productUnits, productReturn, links, scriptLink,
  };
  const clearDraft = useDraft(
    `admin-brief-new${admin.campaignId ? `-${admin.campaignId}` : ''}`,
    draftValues,
    (d) => {
      if (!d) return;
      if (d.brandId) setBrandId(d.brandId);
      setTitle(d.title ?? '');
      setMessage(d.message ?? '');
      setDeliverables(d.deliverables ?? '');
      setCreatorsNeeded(d.creatorsNeeded ?? '');
      setVideosNeeded(d.videosNeeded ?? '');
      setStaticsNeeded(d.staticsNeeded ?? '');
      setContentFormats(new Set(d.contentFormats ?? []));
      // A date kept from before must still fit this campaign.
      setDeadline(d.deadline && (!campaignDue || d.deadline <= campaignDue) ? d.deadline : (campaignDue ?? d.deadline ?? ''));
      setRequiredPlatforms(new Set(d.requiredPlatforms ?? []));
      setProductNeeded(Boolean(d.productNeeded));
      setProductDetails(d.productDetails ?? '');
      setProductUnits(d.productUnits ?? '');
      setProductReturn(Boolean(d.productReturn));
      setLinks(d.links ?? []);
      setScriptLink(d.scriptLink ?? '');
    }
  );
  const dirty = title.trim() !== '' || message.trim() !== '';
  useUnsavedChanges(dirty && !isPending);

  const addLink = () => {
    const link = linkDraft.trim();
    if (!link || links.length >= MAX_LINKS) return;
    setLinks([...links, withScheme(link)]);
    setLinkDraft('');
  };

  const input = () => ({
    title,
    message,
    deliverables,
    creatorsNeeded: parseWholeNumber(creatorsNeeded),
    videosNeeded: parseWholeNumber(videosNeeded),
    staticsNeeded: parseWholeNumber(staticsNeeded),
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

  const save = () => {
    setError('');
    startTransition(async () => {
      let result;
      try {
        result = await createBrief({ brandId, campaignId: admin.campaignId, scriptLink, ...input() });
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
        const uploaded = await uploadBriefReferenceAsAdmin(data);
        if (!uploaded.ok) {
          setError(`Your brief is saved, but a file didn’t attach: ${uploaded.message}`);
          toast.warning('Brief saved, one file didn’t attach', uploaded.message);
          return;
        }
      }
      toast.success('Brief saved');
      onDone(result.briefId, brandId || undefined, result.campaignId);
    });
  };

  const fileCount = newFiles.length;

  return (
    <div className={`${styles.editBrief} u-mb-5`}>
      {!admin.campaignId && (
        <div className={`${styles.selectField} u-mb-4`}>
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
        Brief
      </label>
      <textarea
        id="new-brief-message"
        className={styles.textarea}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        disabled={isPending}
        rows={4}
        placeholder="What the content is for, who it should speak to, and the kind of creator you want."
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
            max={20}
            value={videosNeeded}
            onChange={(e) => setVideosNeeded(e.target.value)}
            placeholder="e.g. 2"
          />
          <FormField
            label="Statics per creator"
            type="number"
            inputMode="numeric"
            min={1}
            max={20}
            value={staticsNeeded}
            onChange={(e) => setStaticsNeeded(e.target.value)}
            placeholder="e.g. 1"
          />
        </div>
        {Number(creatorsNeeded) > 0 && (Number(videosNeeded) > 0 || Number(staticsNeeded) > 0) && (
          <p className={`${styles.meta} u-mb-4`}>
            {workText({ videos: Number(creatorsNeeded) * Number(videosNeeded), statics: Number(creatorsNeeded) * Number(staticsNeeded) })} in total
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
          Notes on the deliverables
        </label>
        <textarea
          id="new-brief-deliverables"
          className={styles.textarea}
          value={deliverables}
          onChange={(e) => setDeliverables(e.target.value)}
          rows={2}
          placeholder="e.g. A hook in the first three seconds, subtitles on every video"
        />
      </fieldset>

      <fieldset className={styles.formGroup} disabled={isPending}>
        <legend className={styles.formGroupTitle}>Product</legend>
        <label className={styles.checkboxRow}>
          <input type="checkbox" checked={productNeeded} onChange={(e) => setProductNeeded(e.target.checked)} />
          Creators need the product
        </label>
        {productNeeded && (
          <>
            <div className={`${styles.formGrid} u-mt-3`}>
              <FormField
                label="Units to send"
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
          Ads, product pages, mood boards or photos. Up to {MAX_LINKS} links and {MAX_FILES} files.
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

      <div className="u-mt-4">
          <FormField label="Starting script link (optional)" type="url" value={scriptLink} onChange={(e) => setScriptLink(e.target.value)} disabled={isPending} placeholder="Each creator’s script starts from this once they sign" />
      </div>

      <div className="u-maxw-xs u-mt-4">
        <FormField label="Deadline" type="date" min={todayIST()} max={campaignDue ?? undefined} value={deadline} onChange={(e) => setDeadline(e.target.value)} disabled={isPending} />
        {campaignDue && <p className={`${styles.meta} u-mt-2`}>The campaign is due {formatDate(campaignDue)}.</p>}
      </div>

      {error && <p className={styles.authNoteError}>{error}</p>}

      <div className={`${styles.actions} u-mt-4`}>
        <Button variant="primary" size="small" disabled={isPending} onClick={save}>
          {isPending ? 'Saving' : 'Save and add creators'}
        </Button>
        <Button variant="ghost" size="small" disabled={isPending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
