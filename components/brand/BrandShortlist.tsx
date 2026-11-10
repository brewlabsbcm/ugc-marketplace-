'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { updateBriefAsBrand } from '@/app/actions/brand-portal';
import { languageLabel } from '@/lib/languages';
import { CONTENT_FORMAT_LABELS } from '@/lib/schemas/brief';
import { PLATFORM_LABELS } from '@/lib/options';
import { cx, formatDate } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import type { BrandDashboardBrief } from '@/lib/data/brief';
import type { BrandApprovalView } from '@/lib/data/approvals';
import type { ShortlistEntry } from '@/lib/journeyStage';
import { brandBriefPhase, brandBriefProgress, type BriefProgress } from '@/lib/nextStep';
import BrandBriefThread from './BrandBriefThread';
import { formatFollowers, samplePreview } from '@/lib/sampleLinks';
import type { BriefMessage, ReferenceFile } from '@/lib/data/operations';
import styles from './brand.module.css';
import { safeHref } from '@/lib/safeUrl';

type Brief = BrandDashboardBrief['brief'];
type Phase = 'all' | 'draft' | 'active' | 'with_bcn' | 'finished';

const PHASES: { key: Phase; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Drafts' },
  { key: 'active', label: 'Active' },
  { key: 'with_bcn', label: 'With BCN' },
  { key: 'finished', label: 'Finished' },
];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Indian digit grouping: ₹1,50,000. */
const formatRupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;

/** The brief's four steps as one tracker, the current one marked and the
 *  counted steps showing how far they have got ("3/5"). */
function ProjectSteps({ steps }: { steps: BriefProgress['steps'] }) {
  return (
    <ol className={styles.steps} aria-label="Project progress">
      {steps.map((step) => (
        <li key={step.label} className={cx(styles.step, styles[`step_${step.state}`])}>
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
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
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
      Sample {index + 1} · {preview.host} ↗
    </a>
  );
}

/** A light look at a creator on the brand's brief: where they're from,
 *  what they make, their Instagram and their sample work. No contact
 *  details or rates: BCN handles the creator. Their script and video in
 *  progress aren't here either; those come through Approvals. */
function CreatorDetail({ creator }: { creator: ShortlistEntry }) {
  return (
    <div className={styles.creatorPreview}>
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
          <p className={styles.sectionTitle} style={{ marginTop: '1rem' }}>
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
function CreatorRow({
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
          <Button variant="primary" size="small" href={ROUTES.brand.approvals} arrow>
            Review {waiting.stageLabel.toLowerCase()}
          </Button>
        )}
        <button type="button" className={styles.textButton} onClick={onToggle} aria-expanded={isOpen}>
          {isOpen ? 'Hide profile' : 'View profile'}
        </button>
      </div>

      {isOpen && <CreatorDetail creator={creator} />}
    </li>
  );
}

/**
 * Title and message only — the same "basic details" admin's own BriefForm
 * edits, deliberately without its shortlist picker or creator journey.
 * app/actions/brand-portal.ts's updateBriefAsBrand is the real boundary
 * (RLS + a guard trigger, migration 0020), this is just the matching UI.
 */
function BriefEditForm({
  briefId,
  initialTitle,
  initialMessage,
  onSaved,
  onCancel,
}: {
  briefId: string;
  initialTitle: string;
  initialMessage: string;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [message, setMessage] = useState(initialMessage);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const save = () => {
    setError('');
    startTransition(async () => {
      const result = await updateBriefAsBrand(briefId, { title, message });
      if (!result.ok) setError(result.message);
      else onSaved();
    });
  };

  return (
    <div className={styles.editBrief}>
      <div style={{ marginBottom: '1rem' }}>
        <FormField label="Brief title" value={title} onChange={(e) => setTitle(e.target.value)} disabled={isPending} />
      </div>

      <label className={styles.filterLabel} htmlFor={`brief-message-${briefId}`}>
        Message
      </label>
      <textarea
        id={`brief-message-${briefId}`}
        className={styles.textarea}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        disabled={isPending}
        rows={4}
      />

      {error && <p className={styles.authNoteError}>{error}</p>}

      <div className={styles.actions}>
        <Button variant="secondary" size="small" disabled={isPending} onClick={save}>
          {isPending ? 'Saving' : 'Save changes'}
        </Button>
        <Button variant="ghost" size="small" disabled={isPending} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function BriefRow({
  brief,
  shortlist,
  approvals,
  messages,
  referenceFiles,
  isOpen,
  onToggle,
}: {
  brief: Brief;
  shortlist: ShortlistEntry[];
  approvals: BrandApprovalView[];
  messages: BriefMessage[];
  referenceFiles: ReferenceFile[];
  isOpen: boolean;
  onToggle: () => void;
}) {
  const router = useRouter();
  const [openCreatorId, setOpenCreatorId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  // Only creators actually doing the work: everyone admin shortlists is
  // inserted as 'accepted'; 'rejected'/'pending' only come from admin's
  // manual override and have no work to show.
  const working = shortlist.filter((c) => c.decision === 'accepted');
  const progress = brandBriefProgress(brief, shortlist);
  const waiting = approvals.filter((a) => a.briefId === brief.id && a.status === 'pending');
  const formats = brief.content_format?.map((f) => CONTENT_FORMAT_LABELS[f]).join(', ');
  const platforms = brief.required_platform?.map((p) => PLATFORM_LABELS[p]).join(', ');
  // What the brief is for at a glance: the creators and videos it asked
  // for, else the creators actually on it.
  const creatorCount = brief.creators_needed ?? (working.length > 0 ? working.length : null);
  const size = [
    creatorCount !== null && plural(creatorCount, 'creator'),
    brief.videos_needed !== null && `${plural(brief.videos_needed, 'video')} each`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article id={`brief-${brief.id}`} className={cx(styles.briefCard, styles.briefAnchor, 'glass')}>
      <button type="button" className={styles.briefHead} onClick={onToggle} aria-expanded={isOpen}>
        <div className={styles.briefHeadMain}>
          <h2 className={styles.briefTitle}>{brief.title}</h2>
          <p className={styles.briefStatus}>{progress.status}</p>
          <p className={styles.briefFacts}>
            {size && <span className={styles.briefSize}>{size}</span>}
            {brief.deadline && <span>Due {formatDate(brief.deadline)}</span>}
            {formats && <span>{formats}</span>}
            <span>Created {formatDate(brief.created_at)}</span>
          </p>
        </div>

        <div className={styles.briefHeadSide}>
          {waiting.length > 0 && <span className={styles.waitingFlag}>{waiting.length} waiting for you</span>}
          {messages.at(-1)?.author === 'bcn' && <span className={styles.waitingFlag}>Message from BCN</span>}
          <div className={styles.progress}>
            <span className={styles.progressLabel}>{Math.round(progress.fraction * 100)}% done</span>
            <span className={styles.progressTrack} aria-hidden="true">
              <span className={styles.progressFill} style={{ width: `${progress.fraction * 100}%` }} />
            </span>
          </div>
          <span className={styles.chevron} aria-hidden="true">
            {isOpen ? '−' : '+'}
          </span>
        </div>
      </button>

      {isOpen && (
        <div className={styles.briefBody}>
          {brief.review_status === 'draft' && brief.return_note && (
            <div className={styles.returnNote}>
              <strong>BCN sent this back with a few questions:</strong>
              <p>{brief.return_note}</p>
              <span>Update the brief and send it again, or reply in Messages below.</span>
            </div>
          )}

          <section className={styles.briefSection}>
            <div className={styles.briefSectionHead}>
              <h3 className={styles.sectionTitle}>Project status</h3>
            </div>
            <ProjectSteps steps={progress.steps} />
          </section>

          {(brief.review_status !== 'draft' || brief.returned_at) && (
            <section className={styles.briefSection}>
              <div className={styles.briefSectionHead}>
                <h3 className={styles.sectionTitle}>Messages with BCN{messages.length > 0 && ` (${messages.length})`}</h3>
              </div>
              <BrandBriefThread briefId={brief.id} messages={messages} />
            </section>
          )}

          <section className={styles.briefSection}>
            <div className={styles.briefSectionHead}>
              <h3 className={styles.sectionTitle}>About this brief</h3>
              {brief.review_status === 'draft' || brief.review_status === 'pending' ? (
                <Button variant="ghost" size="small" href={`/brand/briefs/${brief.id}/edit`}>
                  {brief.review_status === 'draft' ? (brief.returned_at ? 'Update and send again' : 'Continue draft') : 'Edit brief'}
                </Button>
              ) : (
                !isEditing && (
                  <Button variant="ghost" size="small" onClick={() => setIsEditing(true)}>
                    Edit title and description
                  </Button>
                )
              )}
            </div>
            {isEditing ? (
              <BriefEditForm
                briefId={brief.id}
                initialTitle={brief.title}
                initialMessage={brief.message}
                onCancel={() => setIsEditing(false)}
                onSaved={() => {
                  setIsEditing(false);
                  router.refresh();
                }}
              />
            ) : (
              <>
                {brief.message && <p className={styles.briefMessage}>{brief.message}</p>}
                <dl className={styles.factGrid}>
                  <Fact label="Creators">{brief.creators_needed}</Fact>
                  <Fact label="Videos per creator">{brief.videos_needed}</Fact>
                  <Fact label="Max budget">{brief.max_budget !== null && formatRupees(brief.max_budget)}</Fact>
                  <Fact label="Pay per creator">{brief.estimated_pay}</Fact>
                  <Fact label="Content format">{formats}</Fact>
                  <Fact label="Platforms">{platforms}</Fact>
                  <Fact label="Deadline">{brief.deadline && formatDate(brief.deadline)}</Fact>
                  <Fact label="Other deliverables">{brief.deliverables}</Fact>
                  <Fact label="Product">
                    {brief.product_needed &&
                      [
                        brief.product_details,
                        brief.product_units !== null && plural(brief.product_units, 'unit'),
                        brief.product_return ? 'returned after the shoot' : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') ||
                      (brief.product_needed ? 'Creators get the product' : null)}
                  </Fact>
                </dl>
                {(brief.reference_links?.length > 0 || referenceFiles.length > 0) && (
                  <>
                    <p className={styles.sectionTitle} style={{ marginTop: '1rem' }}>
                      References
                    </p>
                    <ul className={styles.refList}>
                      {brief.reference_links.map((link) => (
                        <li key={link}>
                          <a href={safeHref(link)} target="_blank" rel="noopener noreferrer">
                            {link.replace(/^https?:\/\//, '')}
                          </a>
                        </li>
                      ))}
                      {referenceFiles.map((f) => (
                        <li key={f.id}>
                          <a href={`/api/brief-references/${f.id}`} target="_blank" rel="noreferrer">
                            {f.name}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
          </section>

          <section className={styles.briefSection}>
            <div className={styles.briefSectionHead}>
              <h3 className={styles.sectionTitle}>Creators{working.length > 0 && ` (${working.length})`}</h3>
            </div>
            {working.length === 0 ? (
              <p className={styles.empty}>
                {brief.review_status === 'draft'
                  ? 'Send this draft to BCN to get creators on it.'
                  : brief.review_status === 'pending'
                  ? 'Creators appear here once BCN approves this brief and picks them.'
                  : 'BCN is picking creators for this brief. They appear here once confirmed.'}
              </p>
            ) : (
              <ul className={styles.creatorList}>
                {working.map((c) => (
                  <CreatorRow
                    key={c.creatorId}
                    creator={c}
                    waiting={waiting.find((a) => a.creatorId === c.creatorId)}
                    isOpen={openCreatorId === c.creatorId}
                    onToggle={() => setOpenCreatorId((cur) => (cur === c.creatorId ? null : c.creatorId))}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </article>
  );
}

/**
 * The brand's briefs. Each closed brief already answers the questions a
 * brand comes with: where it stands, when it is due, how far the project
 * has got, and whether anything is waiting on them. Opening one shows the
 * project's four-step tracker, the brief's own details and the creators on
 * it, with a way straight to Approvals for anything waiting.
 *
 * Purely a status view: admin's shortlist is the whole approval of a
 * creator, so there is no accept/reject here.
 */
export default function BrandShortlist({
  briefs,
  approvals,
  messagesByBrief = {},
  referenceFilesByBrief = {},
}: {
  briefs: BrandDashboardBrief[];
  approvals: BrandApprovalView[];
  /** Each brief's thread with BCN (migration 0042). */
  messagesByBrief?: Record<string, BriefMessage[]>;
  /** Files the brand attached to each brief (migration 0043). */
  referenceFilesByBrief?: Record<string, ReferenceFile[]>;
}) {
  const [phase, setPhase] = useState<Phase>('all');
  const phaseOf = useMemo(
    () => new Map(briefs.map(({ brief, shortlist }) => [brief.id, brandBriefPhase(brief, shortlist)])),
    [briefs]
  );
  // Open the brief that needs the brand, else the only one there is.
  const [openBriefId, setOpenBriefId] = useState<string | null>(
    () => approvals.find((a) => a.status === 'pending')?.briefId ?? (briefs.length === 1 ? briefs[0].brief.id : null)
  );

  // Arriving from a home row (#brief-<id>): open that brief and bring it
  // into view, so the link lands on the brief, not on a closed list.
  useEffect(() => {
    const id = window.location.hash.match(/^#brief-(.+)$/)?.[1];
    if (!id || !briefs.some(({ brief }) => brief.id === id)) return;
    setPhase('all');
    setOpenBriefId(id);
    requestAnimationFrame(() => document.getElementById(`brief-${id}`)?.scrollIntoView({ block: 'start' }));
  }, [briefs]);

  const count = (key: Phase) =>
    key === 'all' ? briefs.length : briefs.filter(({ brief }) => phaseOf.get(brief.id) === key).length;
  const shown = phase === 'all' ? briefs : briefs.filter(({ brief }) => phaseOf.get(brief.id) === phase);

  return (
    <div className={styles.briefList}>
      <div className={styles.briefToolbar}>
        {briefs.length > 1 ? (
          <div className={styles.phaseTabs} role="tablist" aria-label="Show briefs">
            {PHASES.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={phase === key}
                className={cx(styles.phaseTab, phase === key && styles.phaseTabActive)}
                onClick={() => setPhase(key)}
              >
                {label} <span className={styles.phaseCount}>{count(key)}</span>
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        <Button variant="primary" size="small" href={ROUTES.brand.createBrief}>
          New brief
        </Button>
      </div>

      {briefs.length === 0 ? (
        <p className={styles.empty}>No briefs yet. Start one with New brief.</p>
      ) : shown.length === 0 ? (
        <p className={styles.empty}>No briefs here right now.</p>
      ) : (
        shown.map(({ brief, shortlist }) => (
          <BriefRow
            key={brief.id}
            brief={brief}
            shortlist={shortlist}
            approvals={approvals}
            messages={messagesByBrief[brief.id] ?? []}
            referenceFiles={referenceFilesByBrief[brief.id] ?? []}
            isOpen={openBriefId === brief.id}
            onToggle={() => setOpenBriefId((cur) => (cur === brief.id ? null : brief.id))}
          />
        ))
      )}
    </div>
  );
}
