'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import { createBrief } from '@/app/actions/brief';
import { SOCIAL_PLATFORMS } from '@/lib/schemas/creator';
import { parseWholeNumber } from '@/lib/schemas/brief';
import { PLATFORM_LABELS } from '@/lib/options';
import { ROUTES } from '@/lib/routes';
import type { SocialPlatform } from '@/lib/types';
import styles from './admin.module.css';

/** BCN writing a brief for a brand. Only what BCN owns: the brand's own
 *  answers (creators, videos, budget, pay, format) are asked on the brand's
 *  New brief form, not here. BCN's creator pay can be set now or on the
 *  brief. After saving, the brief opens on its own page, where BCN
 *  publishes it to Find work or shortlists creators. */
export default function NewBriefForm({
  brands,
  initialBrandId,
}: {
  brands: { id: string; name: string }[];
  initialBrandId?: string;
}) {
  const router = useRouter();
  const [brandId, setBrandId] = useState(initialBrandId ?? '');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [deliverables, setDeliverables] = useState('');
  const [deadline, setDeadline] = useState('');
  const [creatorPay, setCreatorPay] = useState('');
  const [requiredPlatforms, setRequiredPlatforms] = useState<Set<SocialPlatform>>(new Set());
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const toggleRequiredPlatform = (platform: SocialPlatform) => {
    setRequiredPlatforms((prev) => {
      const next = new Set(prev);
      if (next.has(platform)) next.delete(platform);
      else next.add(platform);
      return next;
    });
  };

  const create = () => {
    setError('');
    const pay = parseWholeNumber(creatorPay);
    if (creatorPay.trim() && pay === null) {
      setError('Creator pay: use numbers only, e.g. 8,000.');
      return;
    }
    startTransition(async () => {
      const result = await createBrief({
        brandId,
        title,
        message,
        creatorPay: pay,
        deliverables,
        deadline,
        requiredPlatform: Array.from(requiredPlatforms),
      });
      if (!result.ok) setError(result.message);
      else if (result.briefId) router.push(`${ROUTES.admin.brands}/${brandId}/briefs/${result.briefId}`);
    });
  };

  return (
    <div className={styles.card}>
      <p className={styles.cardTitle}>Brief details</p>

      <label className={styles.filterLabel} htmlFor="new-brief-brand">
        Brand
      </label>
      <div style={{ marginTop: '0.4rem', marginBottom: '1.4rem' }}>
        <select
          id="new-brief-brand"
          className={styles.filterSelect}
          value={brandId}
          onChange={(e) => setBrandId(e.target.value)}
          disabled={isPending}
        >
          <option value="">Pick a brand</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <div style={{ marginBottom: '1.4rem' }}>
        <FormField label="Brief title" value={title} onChange={(e) => setTitle(e.target.value)} disabled={isPending} />
      </div>

      <label className={styles.filterLabel} htmlFor="new-brief-message">
        Message
      </label>
      <textarea
        id="new-brief-message"
        className={styles.textarea}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        disabled={isPending}
        rows={5}
        placeholder="What the brand needs. Creators read this on the brief in Find work."
      />

      <label className={styles.filterLabel} htmlFor="new-brief-deliverables" style={{ marginTop: '1.2rem', display: 'block' }}>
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

      <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginTop: '1.2rem' }}>
        <div style={{ flex: '1 1 200px' }}>
          <FormField
            label="Deadline"
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            disabled={isPending}
          />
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

      <div className={styles.priceSide} style={{ marginTop: '1.4rem', maxWidth: 420 }}>
        <FormField
          label="Creator pay (₹ per creator)"
          inputMode="numeric"
          value={creatorPay}
          onChange={(e) => setCreatorPay(e.target.value)}
          disabled={isPending}
          placeholder="e.g. 8,000"
        />
        <p className={styles.muted} style={{ marginTop: '0.6rem' }}>
          BCN&rsquo;s price, the only one creators see. The brand never sees it. You can also set it later.
        </p>
      </div>

      {error && <p className={styles.queueError} style={{ marginTop: '1.2rem' }}>{error}</p>}

      <p className={styles.muted} style={{ marginTop: '1.4rem' }}>
        The brand sees this brief as soon as it is created. Creators see it once you publish it to Find work from the
        brief.
      </p>

      <div className={styles.ctaBar} style={{ marginTop: '1rem' }}>
        <div className={styles.ctaGroup}>
          <Button variant="primary" disabled={isPending} onClick={() => {
              const brandName = brands.find((b) => b.id === brandId)?.name;
              if (!brandName) return create(); // shows "Pick the brand" without asking
              confirm(
                {
                  title: `Create this brief for ${brandName}?`,
                  message: `${brandName} sees it on their Briefs page straight away. Creators don't, until you publish it to Find work.`,
                  confirmLabel: 'Create brief',
                },
                create
              );
            }}>
            {isPending ? 'Creating' : 'Create brief'}
          </Button>
          <Button variant="ghost" href={ROUTES.admin.briefs}>
            Cancel
          </Button>
        </div>
      </div>
      {confirmDialog}
    </div>
  );
}
