'use client';

import { useId, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import Button from '@/components/shared/Button';
import BrandAvatar from '@/components/shared/BrandAvatar';
import { useConfirm } from '@/components/shared/useConfirm';
import StatusPill from '@/components/shared/StatusPill';
import CreatorPreview from './CreatorPreview';
import { addToShortlist, addManyToShortlist, removeFromShortlist, closeAndDeclineRest } from '@/app/actions/brief';
import { deriveJourneyStage, stageTone } from '@/lib/journeyStage';
import type { CreatorRow } from '@/lib/data/admin';
import type { ShortlistEntry } from '@/lib/journeyStage';
import type { Category, BriefDecision } from '@/lib/types';
import styles from './admin.module.css';

const DECISION_LABEL: Record<BriefDecision, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  rejected: 'Rejected',
};

const MAX_RESULTS = 8;

/** Everything a creator can be found by: name, email, city, social handles
 *  and categories, lower-cased into one string. */
function searchText(c: CreatorRow): string {
  return [c.full_name, c.email, c.city, ...c.social_profiles.map((p) => p.handle), ...c.categories.map((x) => x.label)]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/** Whether taking this creator off would lose anything BCN has done with
 *  them on this brief. */
function hasProgress(entry: ShortlistEntry): boolean {
  const j = entry.journey;
  return Boolean(
    j.commercialsAgreedAt ||
      j.mouSentAt ||
      j.signedMouUploadedAt ||
      j.mouReceivedAt ||
      j.finalizedAt ||
      j.shippedAt ||
      j.deliveredAt ||
      j.completedAt ||
      j.paymentCompletedAt ||
      entry.deliverables.script ||
      entry.deliverables.video
  );
}

/**
 * Shortlisting by name: type a name, @handle, email or city, pick a match
 * (click, or arrows and Enter), confirm, and they're on the brief —
 * emailed, with their journey started below. Adding, removing and changing
 * a decision all ask first (useConfirm), since each one reaches the
 * creator.
 */
export default function ShortlistPicker({
  briefId,
  brandId,
  shortlist,
  approvedCreators,
  categories,
  decisions,
  onDecision,
  applicantIds,
  creatorsNeeded,
  openForApplications,
}: {
  briefId: string;
  brandId: string;
  shortlist: ShortlistEntry[];
  approvedCreators: CreatorRow[];
  categories: Category[];
  decisions: Record<string, BriefDecision>;
  onDecision: (creatorId: string, decision: BriefDecision) => void;
  /** Creators who applied to this brief in Find work and are waiting. */
  applicantIds: string[];
  /** How many creators the brand asked for, when it said. */
  creatorsNeeded: number | null;
  openForApplications: boolean;
}) {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [active, setActive] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const [previewing, setPreviewing] = useState<CreatorRow | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isPending, startTransition] = useTransition();

  const onBrief = useMemo(() => new Set(shortlist.map((s) => s.creatorId)), [shortlist]);
  const indexed = useMemo(() => approvedCreators.map((c) => ({ creator: c, text: searchText(c) })), [approvedCreators]);

  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => t.replace(/^@/, ''));
  const browsing = terms.length === 0 && category !== 'all';
  const matches =
    terms.length === 0 && !browsing
      ? []
      : indexed
          .filter(({ creator }) => !onBrief.has(creator.id))
          .filter(({ creator }) => category === 'all' || creator.categories.some((c) => c.id === category))
          .filter(({ text }) => terms.every((t) => text.includes(t)))
          .map(({ creator }) => creator)
          // Names that start with what was typed come first.
          .sort((a, b) => {
            const first = terms[0] ?? '';
            const aStarts = a.full_name.toLowerCase().startsWith(first) ? 0 : 1;
            const bStarts = b.full_name.toLowerCase().startsWith(first) ? 0 : 1;
            return aStarts - bStarts || a.full_name.localeCompare(b.full_name);
          });
  const shown = matches.slice(0, MAX_RESULTS);
  const available = approvedCreators.filter((c) => !onBrief.has(c.id)).length;

  const toggleSelected = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const selectedCreators = approvedCreators.filter((c) => selected.has(c.id) && !onBrief.has(c.id));

  const askAddSelected = () =>
    confirm(
      {
        title: `Add ${selectedCreators.length} creator${selectedCreators.length === 1 ? '' : 's'} to this brief?`,
        message: `${selectedCreators.map((c) => c.full_name).join(', ')}. Each is emailed that they've been shortlisted, and this brief appears in their My campaigns.`,
        confirmLabel: `Add and email ${selectedCreators.length === 1 ? 'them' : `all ${selectedCreators.length}`}`,
      },
      () => {
        setError('');
        setNotice('');
        startTransition(async () => {
          const result = await addManyToShortlist(
            briefId,
            brandId,
            selectedCreators.map((c) => c.id)
          );
          if (!result.ok) setError(result.message);
          else {
            setNotice(result.message);
            setSelected(new Set());
            setQuery('');
            router.refresh();
          }
        });
      }
    );

  const acceptedCount = shortlist.filter((s) => (decisions[s.creatorId] ?? s.decision) === 'accepted').length;
  const full = creatorsNeeded !== null && acceptedCount >= creatorsNeeded;
  const askCloseRest = () =>
    confirm(
      {
        title: 'Close applications and decline the rest?',
        message: `The brief leaves Find work${applicantIds.length ? `, and ${applicantIds.length} waiting applicant${applicantIds.length === 1 ? '' : 's'} ${applicantIds.length === 1 ? 'is' : 'are'} declined (they see "Declined" in Find work, no email)` : ''}. Creators on the shortlist carry on.`,
        confirmLabel: 'Close and decline',
        danger: true,
      },
      () => {
        setError('');
        setNotice('');
        startTransition(async () => {
          const result = await closeAndDeclineRest(briefId, brandId);
          if (!result.ok) setError(result.message);
          else {
            setNotice(result.message);
            router.refresh();
          }
        });
      }
    );

  const askAdd = (creator: CreatorRow) =>
    confirm(
      {
        title: `Add ${creator.full_name} to this brief?`,
        message: `${creator.full_name} is emailed that they've been shortlisted, and this brief appears in their My campaigns.`,
        confirmLabel: 'Add and email them',
      },
      () => add(creator)
    );

  const askRemove = (entry: ShortlistEntry) =>
    confirm(
      {
        title: `Remove ${entry.fullName} from this brief?`,
        message: hasProgress(entry)
          ? 'BCN has already started with them here. Their rate, agreement, shipping and payment records for this brief are deleted with them. This can\'t be undone.'
          : 'They come off the shortlist and the brief leaves their My campaigns. They are not emailed.',
        confirmLabel: 'Remove from brief',
        danger: true,
      },
      () => remove(entry)
    );

  const askDecision = (entry: ShortlistEntry, decision: BriefDecision) =>
    confirm(
      {
        title: `Mark ${entry.fullName} as ${DECISION_LABEL[decision].toLowerCase()}?`,
        message:
          decision === 'accepted'
            ? 'They see this brief in My campaigns and their journey carries on.'
            : 'Only accepted creators see the brief in My campaigns, so it leaves theirs. Their records on it are kept.',
        confirmLabel: `Mark ${DECISION_LABEL[decision].toLowerCase()}`,
        danger: decision === 'rejected',
      },
      () => onDecision(entry.creatorId, decision)
    );

  const add = (creator: CreatorRow) => {
    setError('');
    setNotice('');
    setBusyId(creator.id);
    startTransition(async () => {
      const result = await addToShortlist(briefId, brandId, creator.id);
      setBusyId(null);
      setPreviewing(null);
      if (!result.ok) setError(result.message);
      else {
        setNotice(result.message);
        setQuery('');
        setActive(0);
        router.refresh();
      }
    });
  };

  const remove = (entry: ShortlistEntry) => {
    setError('');
    setNotice('');
    setBusyId(entry.creatorId);
    startTransition(async () => {
      const result = await removeFromShortlist(briefId, brandId, entry.creatorId);
      setBusyId(null);
      if (!result.ok) setError(result.message);
      else {
        setNotice(`${entry.fullName}: ${result.message.toLowerCase()}`);
        router.refresh();
      }
    });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (shown.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % shown.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i - 1 + shown.length) % shown.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const pick = shown[Math.min(active, shown.length - 1)];
      if (pick && !isPending) toggleSelected(pick.id);
    } else if (e.key === 'Escape') {
      setQuery('');
    }
  };

  return (
    <div className={styles.card}>
      <div className={styles.sectionHead}>
        <p className={styles.cardTitle} style={{ marginBottom: 0 }}>
          Shortlist · {shortlist.length} creator{shortlist.length === 1 ? '' : 's'}
        </p>
        {creatorsNeeded !== null && (
          <span className={styles.fillMeter} data-full={full}>
            <span className={styles.fillMeterBar}>
              <span style={{ width: `${Math.min(100, (acceptedCount / creatorsNeeded) * 100)}%` }} />
            </span>
            {acceptedCount} of {creatorsNeeded} picked
          </span>
        )}
      </div>

      {full && (openForApplications || applicantIds.length > 0) && (
        <div className={styles.fullBanner}>
          <span>
            This brief has all {creatorsNeeded} creators the brand asked for
            {openForApplications ? ' but is still open in Find work' : ''}
            {applicantIds.length ? `, with ${applicantIds.length} applicant${applicantIds.length === 1 ? '' : 's'} waiting` : ''}.
          </span>
          <Button variant="secondary" size="small" disabled={isPending} onClick={askCloseRest}>
            Close applications{applicantIds.length ? ' and decline the rest' : ''}
          </Button>
        </div>
      )}

      <div className={styles.pickSearchRow}>
        <div className={styles.pickSearch}>
          <Search size={16} aria-hidden="true" className={styles.pickSearchIcon} />
          <input
            type="search"
            role="combobox"
            aria-expanded={shown.length > 0}
            aria-controls={listId}
            aria-activedescendant={shown.length > 0 ? `${listId}-${Math.min(active, shown.length - 1)}` : undefined}
            aria-label="Add a creator by name"
            placeholder="Add a creator: type a name, @handle, email or city"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            autoComplete="off"
          />
        </div>
        <select
          className={styles.filterSelect}
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setActive(0);
          }}
          aria-label="Category"
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {(terms.length > 0 || browsing) && (
        <ul id={listId} role="listbox" className={styles.pickResults}>
          {shown.length === 0 && (
            <li className={styles.muted} style={{ padding: '0.6rem' }}>
              No approved creator matches{terms.length > 0 ? ` "${query.trim()}"` : ' in this category'} who isn&rsquo;t
              already on this brief.
            </li>
          )}
          {shown.map((c, i) => {
            const handle = c.social_profiles[0]?.handle;
            return (
              <li
                key={c.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                className={styles.pickResult}
                data-active={i === active}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => !isPending && toggleSelected(c.id)}
              >
                <input
                  type="checkbox"
                  checked={selected.has(c.id)}
                  readOnly
                  tabIndex={-1}
                  aria-label={`Select ${c.full_name}`}
                  className={styles.pickCheck}
                />
                <BrandAvatar name={c.full_name} size={32} />
                <span className={styles.pickWho}>
                  <span className={styles.name}>{c.full_name}</span>
                  <span className={styles.muted}>
                    {[handle && `@${handle.replace(/^@/, '')}`, c.city, c.categories.map((x) => x.label).join(', ')]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                {applicantIds.includes(c.id) && <span className={styles.appliedTag}>Applied</span>}
                <button
                  type="button"
                  className={styles.pickPreview}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewing(c);
                  }}
                >
                  Preview
                </button>
                <button
                  type="button"
                  className={styles.pickAdd}
                  onClick={(e) => {
                    e.stopPropagation();
                    askAdd(c);
                  }}
                >
                  {busyId === c.id ? 'Adding…' : 'Add'}
                </button>
              </li>
            );
          })}
          {matches.length > MAX_RESULTS && (
            <li className={styles.muted} style={{ padding: '0.5rem 0.6rem' }}>
              {matches.length - MAX_RESULTS} more. Keep typing to narrow it down.
            </li>
          )}
        </ul>
      )}

      {selectedCreators.length > 0 && (
        <div className={styles.selectionBar}>
          <span>
            <strong>{selectedCreators.length} selected:</strong> {selectedCreators.map((c) => c.full_name).join(', ')}
          </span>
          <span className={styles.ctaGroup}>
            <Button variant="ghost" size="small" disabled={isPending} onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <Button variant="primary" size="small" disabled={isPending} onClick={askAddSelected}>
              Add {selectedCreators.length} creator{selectedCreators.length === 1 ? '' : 's'}
            </Button>
          </span>
        </div>
      )}

      {terms.length === 0 && !browsing && (
        <p className={styles.muted} style={{ marginTop: '0.6rem' }}>
          {available} approved creator{available === 1 ? '' : 's'} can be added. Click (or Enter) to select several,
          then add them together; each is emailed. Pick a category to browse instead.
        </p>
      )}

      {error && <p className={styles.queueError} style={{ marginTop: '0.8rem' }}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk} style={{ marginTop: '0.8rem' }}>{notice}</p>}

      <div className={styles.pickOnBrief}>
        {shortlist.length === 0 ? (
          <p className={styles.muted}>Nobody on this brief yet. Search above to add the first creator.</p>
        ) : (
          shortlist.map((entry) => {
            const decision = decisions[entry.creatorId] ?? entry.decision;
            const stage = deriveJourneyStage({ ...entry, decision }, true);
            return (
              <div key={entry.creatorId} className={styles.pickOnBriefRow}>
                <BrandAvatar name={entry.fullName} size={32} />
                <span className={styles.pickWho}>
                  <span className={styles.name}>{entry.fullName}</span>
                  <span className={styles.muted}>
                    {[entry.instagramHandle && `@${entry.instagramHandle.replace(/^@/, '')}`, entry.categories.map((c) => c.label).join(', ')]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <StatusPill status={stage} tone={stageTone(stage)} label={stage} />
                <select
                  className={styles.filterSelect}
                  value={decision}
                  onChange={(e) => askDecision(entry, e.target.value as BriefDecision)}
                  aria-label={`Decision for ${entry.fullName}`}
                >
                  {Object.entries(DECISION_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <Button
                  variant="ghost"
                  size="small"
                  disabled={isPending}
                  onClick={() => askRemove(entry)}
                >
                  {busyId === entry.creatorId ? 'Removing' : 'Remove'}
                </Button>
              </div>
            );
          })
        )}
      </div>

      {previewing && (
        <CreatorPreview
          creator={previewing}
          onClose={() => setPreviewing(null)}
          actions={
            <Button variant="primary" size="small" disabled={isPending} onClick={() => askAdd(previewing)}>
              {busyId === previewing.id ? 'Adding' : 'Add to shortlist'}
            </Button>
          }
        />
      )}

      {confirmDialog}
    </div>
  );
}
