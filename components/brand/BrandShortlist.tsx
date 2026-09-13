'use client';

import { useState, useTransition } from 'react';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { submitDecision } from '@/app/actions/brand-portal';
import DeliverableReview from './DeliverableReview';
import { languageLabel } from '@/lib/languages';
import { RATE_BAND_OPTIONS } from '@/lib/options';
import { formatDate } from '@/lib/utils';
import type { BrandDashboardBrief } from '@/lib/data/brief';
import { deriveJourneyStage, type ShortlistEntry } from '@/lib/journeyStage';
import styles from './brand.module.css';

const RATE_BAND_LABEL: Record<string, string> = Object.fromEntries(
  RATE_BAND_OPTIONS.map((o) => [o.value, o.label])
);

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

function BriefSection({ brief, shortlist }: { brief: BrandDashboardBrief['brief']; shortlist: ShortlistEntry[] }) {
  const [entries, setEntries] = useState(shortlist);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();

  const decide = (creatorId: string, decision: 'accepted' | 'rejected') => {
    setError('');
    setEntries((prev) => prev.map((e) => (e.creatorId === creatorId ? { ...e, decision } : e)));
    startTransition(async () => {
      const result = await submitDecision(brief.id, creatorId, decision);
      if (!result.ok) setError(result.message);
    });
  };

  return (
    <div style={{ marginBottom: '2.4rem' }}>
      <h2 className={styles.name} style={{ fontSize: 'var(--step-1)', marginBottom: '0.3rem' }}>
        {brief.title}
      </h2>
      {brief.message && <p className={styles.meta}>{brief.message}</p>}
      {entries.length > 0 && <ProgressSummary entries={entries} />}
      {error && <p className={styles.authNoteError}>{error}</p>}

      {entries.length === 0 ? (
        <p className={styles.empty}>Nothing shortlisted here yet.</p>
      ) : (
        <div className={styles.grid}>
          {entries.map((c) => (
            <div key={c.creatorId} className={styles.card}>
              <div className={styles.cardHead}>
                <span className={styles.name}>{c.fullName}</span>
                <StatusPill status={c.decision} />
              </div>
              <p className={styles.meta}>{c.categories.map((cat) => cat.label).join(', ') || 'No category'}</p>
              {c.instagramHandle ? (
                <a
                  className={styles.link}
                  href={`https://instagram.com/${c.instagramHandle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  @{c.instagramHandle}
                </a>
              ) : (
                c.sampleLinks.length > 0 && (
                  <a className={styles.link} href={c.sampleLinks[0]} target="_blank" rel="noopener noreferrer">
                    Portfolio &rarr;
                  </a>
                )
              )}
              {c.instagramHandle && c.sampleLinks.length > 0 && (
                <div className={styles.sampleLinks}>
                  {c.sampleLinks.map((url) => (
                    <a key={url} href={url} target="_blank" rel="noopener noreferrer" className={styles.link}>
                      {url}
                    </a>
                  ))}
                </div>
              )}
              {!c.instagramHandle && c.sampleLinks.length === 0 && <p className={styles.meta}>No portfolio on file</p>}
              <p className={styles.meta} style={{ marginTop: '0.5rem' }}>
                {c.contentStyles.join(', ') || 'No content styles listed'}
              </p>
              <p className={styles.meta}>{c.languages.map(languageLabel).join(', ') || 'No languages listed'}</p>
              {c.rateBand && <p className={styles.meta}>{RATE_BAND_LABEL[c.rateBand] ?? c.rateBand}</p>}
              {c.decidedAt && (
                <p className={styles.meta}>
                  {c.decision === 'accepted' ? 'Accepted' : 'Rejected'} {formatDate(c.decidedAt)}
                </p>
              )}
              <div className={styles.actions}>
                <Button
                  variant="secondary"
                  size="small"
                  disabled={isPending || c.decision === 'accepted'}
                  onClick={() => decide(c.creatorId, 'accepted')}
                >
                  Accept
                </Button>
                <Button
                  variant="danger"
                  size="small"
                  disabled={isPending || c.decision === 'rejected'}
                  onClick={() => decide(c.creatorId, 'rejected')}
                >
                  Reject
                </Button>
              </div>
              {c.decision === 'accepted' && (
                <>
                  {/* Reaching this dashboard at all means the brief is
                      shared — RLS is the actual gate, see migration 0014. */}
                  <p className={styles.meta} style={{ marginTop: '0.5rem' }}>
                    Status: {deriveJourneyStage(c, true)}
                  </p>
                  <DeliverableReview type="script" deliverable={c.deliverables.script} />
                  <DeliverableReview type="video" deliverable={c.deliverables.video} />
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function BrandShortlist({ briefs }: { briefs: BrandDashboardBrief[] }) {
  if (briefs.length === 0) {
    return <p className={styles.empty}>No briefs yet. BCM will add one when there&rsquo;s a shortlist for you.</p>;
  }

  return (
    <div>
      {briefs.map(({ brief, shortlist }) => (
        <BriefSection key={brief.id} brief={brief} shortlist={shortlist} />
      ))}
    </div>
  );
}
