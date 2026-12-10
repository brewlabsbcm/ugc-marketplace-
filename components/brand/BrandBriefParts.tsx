'use client';

/* Pieces of a brand's brief page (app/brand/(portal)/briefs/[id]): the
   progress tracker, facts, creators and the title editor. */

import { useState, useTransition } from 'react';
import { Check } from '@/components/ui/icons';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { languageLabel } from '@/lib/languages';
import { cx } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import type { BrandApprovalView } from '@/lib/data/approvals';
import type { ShortlistEntry } from '@/lib/journeyStage';
import type { BrandCreatorProfile } from '@/lib/data/brandCreators';
import type { BriefProgress } from '@/lib/nextStep';
import { formatFollowers, samplePreview } from '@/lib/sampleLinks';
import styles from './brand.module.css';
import InstagramStats from '@/components/shared/InstagramStats';
import { safeHref } from '@/lib/safeUrl';
import { toast } from '@/lib/toast';

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Indian digit grouping: ₹1,50,000. */
export const formatRupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** The brief's four steps as one tracker, the current one marked and the
 *  counted steps showing how far they have got ("3/5"). */
export function ProjectSteps({ steps }: { steps: BriefProgress['steps'] }) {
  return (
    <ol className={styles.steps} aria-label="Project progress">
      {steps.map((step) => (
        <li key={step.label} className={cx(styles.step, styles[`step_${step.state}`])}>
          {step.state === 'done' && <Check size={13} strokeWidth={2.4} aria-hidden="true" />}
          {step.label}
          {step.count && step.state !== 'done' && (
            <span className={styles.stepCount}>
              {step.count.done}/{step.count.of}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

/** One labelled fact; skipped when there is nothing to say. */
export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  if (!children) return null;
  return (
    <div className={styles.fact}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** One of the creator's sample videos, playing in place where it can. */
function SampleWork({ url, index }: { url: string; index: number }) {
  const preview = samplePreview(url);
  if (preview.kind === 'video') {
    return <video className={styles.sampleFrame} src={preview.src} controls playsInline preload="metadata" />;
  }
  if (preview.kind === 'embed') {
    return (
      <iframe
        className={styles.sampleFrame}
        data-shape={preview.shape}
        src={preview.src}
        title={`Sample ${index + 1}`}
        loading="lazy"
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    );
  }
  return (
    <a href={safeHref(url)} target="_blank" rel="noopener noreferrer" className={styles.sampleLink}>
      Sample {index + 1} · {preview.host}
    </a>
  );
}

/** A light look at a creator on the brand's brief: where they're from,
 *  what they make, their Instagram and their sample work. No contact
 *  details or rates: BCN handles the creator. Their script and video in
 *  progress aren't here either; those come through Approvals. */
export function CreatorDetail({ creator }: { creator: BrandCreatorProfile }) {
  return (
    <div className={styles.creatorPreview}>
      {creator.verifiedInstagram && (
        <div className="u-mb-4">
          <InstagramStats data={creator.verifiedInstagram} />
        </div>
      )}
      <dl className={styles.factGrid}>
        <Fact label="City">{creator.city}</Fact>
        <Fact label="Category">{creator.categories.map((cat) => cat.label).join(', ')}</Fact>
        <Fact label="Languages">{creator.languages.map(languageLabel).join(', ')}</Fact>
        <Fact label="Instagram">
          {creator.instagramHandle && (
            <a
              href={`https://instagram.com/${creator.instagramHandle.replace(/^@/, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.link}
            >
              @{creator.instagramHandle.replace(/^@/, '')}
              {creator.instagramFollowers !== null && ` · ${formatFollowers(creator.instagramFollowers)} followers`}
            </a>
          )}
        </Fact>
      </dl>
      {creator.sampleLinks.length > 0 && (
        <>
          <p className={`${styles.sectionTitle} u-mt-4`}>
            Sample work
          </p>
          <div className={styles.sampleGrid}>
            {creator.sampleLinks.map((url, i) => (
              <SampleWork key={url} url={url} index={i} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** One creator on a brief: who they are, and a way straight to Approvals
 *  when their work is waiting on the brand. Their own progress is not
 *  shown: the brief's tracker covers the project as a whole. Opens for
 *  their profile. */
export function CreatorRow({
  creator,
  waiting,
  isOpen,
  onToggle,
}: {
  creator: ShortlistEntry;
  waiting: BrandApprovalView | undefined;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <li className={cx(styles.creatorRow, waiting && styles.creatorRowWaiting)}>
      <div className={styles.creatorTop}>
        <div className={styles.creatorWho}>
          <span className={styles.name}>{creator.fullName}</span>
          {creator.verifiedInstagram && <span className={styles.verifiedTag}>Verified audience</span>}
          {creator.instagramHandle && (
            <a
              className={styles.handle}
              href={`https://instagram.com/${creator.instagramHandle}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              @{creator.instagramHandle}
            </a>
          )}
        </div>
      </div>

      <div className={styles.creatorActions}>
        {waiting && (
          <Button variant="primary" size="small" href={ROUTES.brand.approvals}>
            Review {waiting.stageLabel.toLowerCase()}
          </Button>
        )}
        <button type="button" className={styles.textButton} onClick={onToggle} aria-expanded={isOpen}>
          {isOpen ? 'Hide profile' : 'Profile'}
        </button>
      </div>

      {isOpen && <CreatorDetail creator={creator} />}
    </li>
  );
}


