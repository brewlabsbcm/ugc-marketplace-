'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { useConfirm } from '@/components/shared/useConfirm';
import { toast } from '@/lib/toast';
import { resolveSystemEvent } from '@/app/actions/health';
import type { SystemEventRow } from '@/lib/data/health';
import { formatDateTime } from '@/lib/utils';
import styles from './admin.module.css';

/** Every problem the app recorded, open ones first. Resolving one only
 *  hides it: if it happens again it comes back as a new problem. */
export default function HealthEvents({ events, labels }: { events: SystemEventRow[]; labels: Record<string, string> }) {
  const [confirm, confirmDialog] = useConfirm();
  const [isPending, startTransition] = useTransition();
  const [openId, setOpenId] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const shown = events.filter((e) => showResolved || !e.resolvedAt);

  return (
    <div className={styles.card}>
      {confirmDialog}
      <div className={styles.sectionHead}>
        <p className={styles.cardTitle}>Problems</p>
        <Button variant="ghost" size="small" onClick={() => setShowResolved(!showResolved)}>
          {showResolved ? 'Hide resolved' : 'Show resolved'}
        </Button>
      </div>
      {shown.length === 0 ? (
        <p className={styles.muted}>Nothing open. Server errors, page crashes and failed emails show up here as they happen.</p>
      ) : (
        <div className={styles.historyTable}>
          {shown.map((e) => (
            <div key={e.id}>
              <div className={styles.historyRow}>
                <button
                  type="button"
                  className={`${styles.inboxMain} ${styles.rowToggle}`}
                  onClick={() => setOpenId(openId === e.id ? null : e.id)}
                  aria-expanded={openId === e.id}
                >
                  <span className={styles.name}>{e.message}</span>
                  <span className={styles.muted}>
                    {labels[e.source] ?? e.source}
                    {typeof e.details.path === 'string' && ` · ${e.details.path}`}
                  </span>
                </button>
                <StatusPill
                  status={e.level}
                  tone={e.resolvedAt ? 'neutral' : e.level === 'error' ? 'danger' : 'warning'}
                  label={e.resolvedAt ? 'Resolved' : e.level === 'error' ? 'Error' : 'Warning'}
                />
                <span className={styles.muted}>
                  {e.count > 1 ? `${e.count} times, last ` : ''}
                  {formatDateTime(e.lastSeenAt)}
                </span>
                <span className={styles.ctaGroup}>
                  {!e.resolvedAt && (
                    <Button
                      variant="ghost"
                      size="small"
                      disabled={isPending}
                      onClick={() =>
                        confirm(
                          {
                            title: 'Mark this as resolved?',
                            message: 'It leaves the open list. If it happens again, it shows up as a new problem.',
                            confirmLabel: 'Mark resolved',
                          },
                          () =>
                            startTransition(async () => {
                              toast.result(await resolveSystemEvent(e.id), 'Marked resolved');
                            })
                        )
                      }
                    >
                      Resolve
                    </Button>
                  )}
                </span>
              </div>
              {openId === e.id && (
                <div className={styles.eventDetails}>
                  {[
                    `First seen ${formatDateTime(e.firstSeenAt)}, last seen ${formatDateTime(e.lastSeenAt)}`,
                    e.resolvedAt ? `Resolved ${formatDateTime(e.resolvedAt)} by ${e.resolvedBy}` : null,
                    ...Object.entries(e.details)
                      .filter(([, v]) => v !== null && v !== '')
                      .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`),
                  ]
                    .filter(Boolean)
                    .join('\n')}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
