'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Mail, MessageSquareText, Activity } from 'lucide-react';
import Button from '@/components/shared/Button';
import { addBriefNote } from '@/app/actions/brief';
import type { TimelineEntry } from '@/lib/data/operations';
import { cx } from '@/lib/utils';
import styles from './admin.module.css';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'activity', label: 'Activity' },
  { key: 'note', label: 'Notes' },
  { key: 'email', label: 'Emails' },
] as const;

const ICON = { activity: Activity, note: MessageSquareText, email: Mail };

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Everything that happened on the brief, who did it, every email sent
 *  about it, and BCN's own notes, newest first. Notes are internal: the
 *  brand and creators never see them. */
export default function BriefTimeline({
  briefId,
  brandId,
  entries,
}: {
  briefId: string;
  brandId: string;
  entries: TimelineEntry[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('all');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const add = () => {
    setError('');
    startTransition(async () => {
      const result = await addBriefNote(briefId, brandId, note);
      if (!result.ok) setError(result.message);
      else {
        setNote('');
        router.refresh();
      }
    });
  };

  const shown = entries.filter((e) => filter === 'all' || e.kind === filter);

  return (
    <div>
      <div className={styles.card}>
        <p className={styles.cardTitle}>Add a note</p>
        <textarea
          className={styles.textarea}
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Only BCN sees notes. E.g. called the brand, they want Hindi voiceovers."
          disabled={isPending}
        />
        {error && <p className={styles.queueError}>{error}</p>}
        <div className={styles.actions} style={{ marginTop: '0.6rem' }}>
          <Button variant="secondary" size="small" disabled={isPending || !note.trim()} onClick={add}>
            {isPending ? 'Adding' : 'Add note'}
          </Button>
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.sectionHead}>
          <p className={styles.cardTitle} style={{ marginBottom: 0 }}>
            Timeline
          </p>
          <nav className={styles.filterTabs} aria-label="Show">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                className={cx(styles.filterTab, filter === f.key && styles.filterTabActive)}
                aria-pressed={filter === f.key}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
                <span className={styles.filterCount}>
                  {f.key === 'all' ? entries.length : entries.filter((e) => e.kind === f.key).length}
                </span>
              </button>
            ))}
          </nav>
        </div>

        {shown.length === 0 ? (
          <p className={styles.muted}>
            {entries.length === 0
              ? 'Nothing recorded yet. From now on, every step, note and email on this brief shows up here.'
              : 'Nothing of this kind yet.'}
          </p>
        ) : (
          <ol className={styles.timeline}>
            {shown.map((e) => {
              const Icon = ICON[e.kind];
              return (
                <li key={`${e.kind}-${e.id}`} className={styles.timelineItem} data-kind={e.kind}>
                  <Icon size={14} aria-hidden="true" className={styles.timelineIcon} />
                  <div>
                    <p className={styles.timelineText}>
                      {e.summary}
                      {e.kind === 'email' && e.delivered === false && <span className={styles.overdueBadge}> Not delivered</span>}
                    </p>
                    <p className={styles.muted}>
                      {when(e.at)}
                      {e.actor && ` · ${e.actor}`}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
