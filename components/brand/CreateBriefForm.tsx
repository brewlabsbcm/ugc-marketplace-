'use client';

import { useState, useTransition } from 'react';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { submitBriefAsBrand } from '@/app/actions/brand-portal';
import { CONTENT_FORMATS, CONTENT_FORMAT_LABELS } from '@/lib/schemas/brief';
import { SOCIAL_PLATFORMS } from '@/lib/schemas/creator';
import { PLATFORM_LABELS } from '@/lib/options';
import type { ContentFormat } from '@/lib/types';
import type { SocialPlatform } from '@/lib/types';
import { cx } from '@/lib/utils';
import styles from './brand.module.css';

/** Same visual shape as BriefEditForm in BrandShortlist.tsx — this is the
 *  brand's other write surface on `briefs`, just an insert instead of an
 *  update. submitBriefAsBrand (app/actions/brand-portal.ts) is the real
 *  boundary: RLS forces the row into review_status='pending' regardless of
 *  what this form sends. */
export default function CreateBriefForm({ onCancel, onSubmitted }: { onCancel: () => void; onSubmitted: () => void }) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [deliverables, setDeliverables] = useState('');
  const [estimatedPay, setEstimatedPay] = useState('');
  const [contentFormats, setContentFormats] = useState<Set<ContentFormat>>(new Set());
  const [deadline, setDeadline] = useState('');
  const [requiredPlatforms, setRequiredPlatforms] = useState<Set<SocialPlatform>>(new Set());
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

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

  const submit = () => {
    setError('');
    startTransition(async () => {
      const result = await submitBriefAsBrand({
        title,
        message,
        deliverables,
        estimatedPay,
        contentFormat: Array.from(contentFormats),
        deadline,
        requiredPlatform: Array.from(requiredPlatforms),
      });
      if (!result.ok) setError(result.message);
      else onSubmitted();
    });
  };

  return (
    <div className={cx(styles.editBrief, 'glass')} style={{ marginBottom: '1.4rem' }}>
      <p className={styles.name} style={{ marginBottom: '0.8rem' }}>
        Request a new brief
      </p>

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

      <label className={styles.filterLabel} htmlFor="new-brief-deliverables" style={{ marginTop: '1rem', display: 'block' }}>
        Deliverables
      </label>
      <textarea
        id="new-brief-deliverables"
        className={styles.textarea}
        value={deliverables}
        onChange={(e) => setDeliverables(e.target.value)}
        disabled={isPending}
        rows={2}
        placeholder="e.g. 2 Instagram Reels + 1 Story"
      />

      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginTop: '1rem' }}>
        <div style={{ flex: '1 1 180px' }}>
          <FormField
            label="Estimated pay"
            value={estimatedPay}
            onChange={(e) => setEstimatedPay(e.target.value)}
            disabled={isPending}
            placeholder="e.g. ₹15,000 - ₹25,000"
          />
        </div>
        <div style={{ flex: '1 1 180px' }}>
          <FormField
            label="Deadline"
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            disabled={isPending}
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
        <div style={{ flex: '1 1 180px' }}>
          <span className={styles.filterLabel}>Content format</span>
          <div className={styles.checkboxList} style={{ marginTop: '0.5rem' }}>
            {CONTENT_FORMATS.map((f) => (
              <label key={f} className={styles.checkboxRow}>
                <input
                  type="checkbox"
                  checked={contentFormats.has(f)}
                  onChange={() => toggleContentFormat(f)}
                  disabled={isPending}
                />
                {CONTENT_FORMAT_LABELS[f]}
              </label>
            ))}
          </div>
        </div>
        <div style={{ flex: '1 1 180px' }}>
          <span className={styles.filterLabel}>Required platform</span>
          <div className={styles.checkboxList} style={{ marginTop: '0.5rem' }}>
            {SOCIAL_PLATFORMS.map((p) => (
              <label key={p} className={styles.checkboxRow}>
                <input
                  type="checkbox"
                  checked={requiredPlatforms.has(p)}
                  onChange={() => toggleRequiredPlatform(p)}
                  disabled={isPending}
                />
                {PLATFORM_LABELS[p]}
              </label>
            ))}
          </div>
        </div>
      </div>

      {error && <p className={styles.authNoteError}>{error}</p>}

      <div className={styles.actions} style={{ marginTop: '1rem' }}>
        <Button variant="primary" size="small" disabled={isPending} onClick={submit}>
          {isPending ? 'Submitting' : 'Submit for review'}
        </Button>
        <Button variant="ghost" size="small" disabled={isPending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
