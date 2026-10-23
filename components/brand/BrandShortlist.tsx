'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import DeliverableReview from './DeliverableReview';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { updateBriefAsBrand } from '@/app/actions/brand-portal';
import { languageLabel } from '@/lib/languages';
import { cx, formatDate } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import type { BrandDashboardBrief } from '@/lib/data/brief';
import { deriveJourneyStage, type ShortlistEntry } from '@/lib/journeyStage';
import styles from './brand.module.css';

function ProgressSummary({ entries }: { entries: ShortlistEntry[] }) {
  const accepted = entries.filter((e) => e.decision === 'accepted').length;
  const rejected = entries.filter((e) => e.decision === 'rejected').length;
  const pending = entries.filter((e) => e.decision === 'pending').length;

  return (
    <p className={styles.meta}>
      {accepted} accepted &middot; {rejected} rejected &middot; {pending} pending
    </p>
  );
}

/** Everything about one creator beyond name + decision — portfolio, rate,
 *  and the script (video is deliberately not shown here any more — the
 *  Approvals tab, driven by admin's "Send to brand for approval," is the
 *  one place a brand sees and acts on a video now; this passive duplicate
 *  copy of the same status was a second source of truth with no action
 *  attached to it). Hidden until the creator's row is opened, which is the
 *  whole fix for "too cluttered": a brand with several shortlisted
 *  creators used to see all of this, for all of them, all the time.
 *  Purely informational — a brand has no accept/reject decision to make on
 *  a creator at all anymore; admin's own shortlist action is the whole
 *  approval now (see replaceShortlist, app/actions/brief.ts). */
function CreatorDetail({ creator }: { creator: ShortlistEntry }) {
  return (
    <div className={styles.creatorDetail}>
      <p className={styles.meta}>{creator.categories.map((cat) => cat.label).join(', ') || 'No category'}</p>
      {creator.instagramHandle ? (
        <a
          className={styles.link}
          href={`https://instagram.com/${creator.instagramHandle}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          @{creator.instagramHandle}
        </a>
      ) : (
        creator.sampleLinks.length > 0 && (
          <a className={styles.link} href={creator.sampleLinks[0]} target="_blank" rel="noopener noreferrer">
            Portfolio &rarr;
          </a>
        )
      )}
      {creator.instagramHandle && creator.sampleLinks.length > 0 && (
        <div className={styles.sampleLinks}>
          {creator.sampleLinks.map((url) => (
            <a key={url} href={url} target="_blank" rel="noopener noreferrer" className={styles.link}>
              {url}
            </a>
          ))}
        </div>
      )}
      {!creator.instagramHandle && creator.sampleLinks.length === 0 && <p className={styles.meta}>No portfolio on file</p>}
      <p className={styles.meta}>{creator.contentStyles.join(', ') || 'No content styles listed'}</p>
      <p className={styles.meta}>{creator.languages.map(languageLabel).join(', ') || 'No languages listed'}</p>
      {creator.decidedAt && <p className={styles.meta}>Accepted {formatDate(creator.decidedAt)}</p>}

      <DeliverableReview deliverable={creator.deliverables.script} />
    </div>
  );
}

/** Every row here is already accepted — that's the only decision left in a
 *  brief's ongoing shortlist (see BriefRow's filter below) — so a repeated
 *  "Accepted" pill on every row would just be noise. The journey stage is
 *  the actually useful at-a-glance fact instead. */
function CreatorRow({
  creator,
  isOpen,
  onToggle,
}: {
  creator: ShortlistEntry;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <div className={styles.creatorRow}>
      <button type="button" className={styles.creatorRowHead} onClick={onToggle} aria-expanded={isOpen}>
        <span className={styles.name}>{creator.fullName}</span>
        <span className={styles.creatorRowStage}>{deriveJourneyStage(creator, true)}</span>
        <span className={styles.chevron} aria-hidden="true">
          {isOpen ? '−' : '+'}
        </span>
      </button>

      {isOpen && <CreatorDetail creator={creator} />}
    </div>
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
  isOpen,
  onToggle,
}: {
  brief: BrandDashboardBrief['brief'];
  shortlist: ShortlistEntry[];
  isOpen: boolean;
  onToggle: () => void;
}) {
  const router = useRouter();
  const [openCreatorId, setOpenCreatorId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  // A brief's ongoing status is only about creators actually doing the
  // work. Every freshly-shortlisted creator is inserted as 'accepted'
  // already (admin's shortlist action is the whole approval now — brands
  // don't decide); 'rejected'/'pending' only ever happen via admin's own
  // manual override, and a creator in either of those states has no work
  // status to show here, so they're left out rather than shown as clutter.
  const working = shortlist.filter((c) => c.decision === 'accepted');

  return (
    <div className={cx(styles.briefCard, 'glass')}>
      <button type="button" className={styles.briefHead} onClick={onToggle} aria-expanded={isOpen}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <h2 className={styles.name}>{brief.title}</h2>
            {brief.origin === 'brand' && brief.review_status !== 'approved' && (
              <StatusPill status={brief.review_status} />
            )}
          </div>
          {brief.review_status === 'pending' ? (
            <p className={styles.meta}>Submitted — BCN is reviewing this request.</p>
          ) : shortlist.length > 0 ? (
            <ProgressSummary entries={shortlist} />
          ) : (
            <p className={styles.meta}>Nothing shortlisted yet</p>
          )}
        </div>
        <span className={styles.chevron} aria-hidden="true">
          {isOpen ? '−' : '+'}
        </span>
      </button>

      {!isEditing && (
        <div style={{ padding: '0 var(--space-5)', marginTop: '-0.4rem' }} onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="small" onClick={() => setIsEditing(true)}>
            Edit brief
          </Button>
        </div>
      )}

      {isEditing && (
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
      )}

      {isOpen && (
        <div className={styles.briefBody}>
          {brief.message && <p className={styles.meta}>{brief.message}</p>}

          {working.length === 0 ? (
            <p className={styles.empty}>
              {shortlist.length === 0 ? 'Nothing shortlisted here yet.' : 'No creators actively working on this yet.'}
            </p>
          ) : (
            <div className={styles.creatorList}>
              {working.map((c) => (
                <CreatorRow
                  key={c.creatorId}
                  creator={c}
                  isOpen={openCreatorId === c.creatorId}
                  onToggle={() => setOpenCreatorId((cur) => (cur === c.creatorId ? null : c.creatorId))}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Two levels of disclosure, both collapsed by default: briefs, then the
 *  creators shortlisted on whichever one is open, then one creator's full
 *  status on top of that. A brand with several briefs — each with several
 *  creators, each carrying portfolio + journey + script/video detail — used
 *  to see everything, for everyone, at once; now landing here shows just
 *  brief titles and a one-line progress count.
 *
 *  Purely a status view — there's no Accept/Reject anywhere in the brand
 *  portal at all anymore. Admin's own shortlist decision is the whole
 *  approval now; a brand just watches what's happening on their brief. */
export default function BrandShortlist({ briefs }: { briefs: BrandDashboardBrief[] }) {
  const [openBriefId, setOpenBriefId] = useState<string | null>(briefs.length === 1 ? briefs[0].brief.id : null);

  return (
    <div className={styles.briefList}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 'var(--space-4)' }}>
        <Button variant="secondary" size="small" href={ROUTES.brand.createBrief}>
          + New brief
        </Button>
      </div>

      {briefs.length === 0 ? (
        <p className={styles.empty}>No briefs yet. BCN will add one, or start one yourself above.</p>
      ) : (
        briefs.map(({ brief, shortlist }) => (
          <BriefRow
            key={brief.id}
            brief={brief}
            shortlist={shortlist}
            isOpen={openBriefId === brief.id}
            onToggle={() => setOpenBriefId((cur) => (cur === brief.id ? null : brief.id))}
          />
        ))
      )}
    </div>
  );
}
