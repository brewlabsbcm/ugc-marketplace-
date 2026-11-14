'use client';

import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import Button from '@/components/shared/Button';
import { BriefEditForm, CreatorRow, Fact, ProjectSteps, formatRupees, plural } from './BrandBriefParts';
import BrandBriefThread from './BrandBriefThread';
import { CONTENT_FORMAT_LABELS } from '@/lib/schemas/brief';
import { PLATFORM_LABELS } from '@/lib/options';
import { brandBriefPath, ROUTES } from '@/lib/routes';
import { formatDate } from '@/lib/utils';
import { safeHref } from '@/lib/safeUrl';
import type { BriefProgress } from '@/lib/nextStep';
import type { BrandDashboardBrief } from '@/lib/data/brief';
import type { BrandApprovalView } from '@/lib/data/approvals';
import type { BriefMessage, ReferenceFile } from '@/lib/data/operations';
import styles from './BrandBriefView.module.css';

export type BriefTabKey = 'overview' | 'creators' | 'videos' | 'messages';

/** The body of a brand's brief page, one tab at a time. */
export default function BrandBriefView({
  tab,
  entry,
  progress,
  approvals,
  messages,
  files,
}: {
  tab: BriefTabKey;
  entry: BrandDashboardBrief;
  progress: BriefProgress;
  approvals: BrandApprovalView[];
  messages: BriefMessage[];
  files: ReferenceFile[];
}) {
  const { brief, shortlist } = entry;
  const working = shortlist.filter((c) => c.decision === 'accepted');
  const [openCreator, setOpenCreator] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  if (tab === 'creators') {
    if (working.length === 0) {
      return (
        <p className={styles.empty}>
          {brief.review_status === 'pending'
            ? 'Creators appear here once BCN accepts this brief and picks them.'
            : 'BCN is picking creators for this brief. They appear here once confirmed.'}
        </p>
      );
    }
    return (
      <ul className={styles.creators}>
        {working.map((c) => (
          <CreatorRow
            key={c.creatorId}
            creator={c}
            waiting={approvals.find((a) => a.creatorId === c.creatorId && a.status === 'pending')}
            isOpen={openCreator === c.creatorId}
            onToggle={() => setOpenCreator((cur) => (cur === c.creatorId ? null : c.creatorId))}
          />
        ))}
      </ul>
    );
  }

  if (tab === 'videos') {
    if (approvals.length === 0) {
      return <p className={styles.empty}>Scripts and videos show here as BCN sends them to you. Each has a link to the file.</p>;
    }
    return (
      <ul className={styles.videos}>
        {approvals.map((a) => (
          <li key={a.id} className={styles.video}>
            <div className={styles.videoMain}>
              <span className={styles.videoTitle}>
                {a.creatorName} · {a.stageLabel}
              </span>
              <span className={styles.videoMeta}>
                {a.status === 'approved'
                  ? `Approved ${formatDate(a.respondedAt ?? a.createdAt)}`
                  : a.status === 'changes_requested'
                    ? `You asked for changes ${formatDate(a.respondedAt ?? a.createdAt)}`
                    : `Sent to you ${formatDate(a.createdAt)}`}
              </span>
            </div>
            <div className={styles.videoActions}>
              {a.link && (
                <a href={safeHref(a.link)} target="_blank" rel="noopener noreferrer" className={styles.open}>
                  Open file <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}
              {a.status === 'pending' && (
                <Button size="small" href={ROUTES.brand.approvals}>
                  Review
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    );
  }

  if (tab === 'messages') {
    return <BrandBriefThread briefId={brief.id} messages={messages} />;
  }

  const formats = brief.content_format?.map((f) => CONTENT_FORMAT_LABELS[f]).join(', ');
  const platforms = brief.required_platform?.map((p) => PLATFORM_LABELS[p]).join(', ');
  const product = brief.product_needed
    ? [brief.product_details, brief.product_units !== null && plural(brief.product_units, 'unit'), brief.product_return ? 'returned after the shoot' : null]
        .filter(Boolean)
        .join(' · ') || 'Creators get the product'
    : null;
  const editable = brief.review_status === 'draft' || brief.review_status === 'pending';

  return (
    <div className={styles.overview}>
      {brief.review_status === 'draft' && brief.return_note && (
        <div className={styles.returnNote}>
          <strong>BCN sent this back with questions</strong>
          <p>{brief.return_note}</p>
        </div>
      )}

      <section className={styles.block}>
        <h2 className={styles.blockTitle}>Progress</h2>
        <ProjectSteps steps={progress.steps} />
      </section>

      <section className={styles.block}>
        <div className={styles.blockHead}>
          <h2 className={styles.blockTitle}>The brief</h2>
          {editable ? (
            <Button variant="ghost" size="small" href={`${brandBriefPath(brief.id)}/edit`}>
              Edit brief
            </Button>
          ) : (
            !editing && (
              <Button variant="ghost" size="small" onClick={() => setEditing(true)}>
                Edit title and description
              </Button>
            )
          )}
        </div>
        {editing ? (
          <BriefEditForm
            briefId={brief.id}
            initialTitle={brief.title}
            initialMessage={brief.message}
            onCancel={() => setEditing(false)}
            onSaved={() => setEditing(false)}
          />
        ) : (
          <>
            {brief.message && <p className={styles.message}>{brief.message}</p>}
            <dl className={styles.facts}>
              <Fact label="Creators">{brief.creators_needed}</Fact>
              <Fact label="Videos per creator">{brief.videos_needed}</Fact>
              <Fact label="Deadline">{brief.deadline && formatDate(brief.deadline)}</Fact>
              <Fact label="Content format">{formats}</Fact>
              <Fact label="Platforms">{platforms}</Fact>
              <Fact label="Budget">{brief.max_budget !== null && formatRupees(brief.max_budget)}</Fact>
              <Fact label="Pay per creator">{brief.estimated_pay}</Fact>
              <Fact label="Product">{product}</Fact>
              <Fact label="Other deliverables">{brief.deliverables}</Fact>
            </dl>
          </>
        )}
      </section>

      {(brief.reference_links?.length > 0 || files.length > 0) && (
        <section className={styles.block}>
          <h2 className={styles.blockTitle}>References</h2>
          <ul className={styles.refs}>
            {brief.reference_links.map((link) => (
              <li key={link}>
                <a href={safeHref(link)} target="_blank" rel="noopener noreferrer">
                  {link.replace(/^https?:\/\//, '')}
                </a>
              </li>
            ))}
            {files.map((f) => (
              <li key={f.id}>
                <a href={`/api/brief-references/${f.id}`} target="_blank" rel="noreferrer">
                  {f.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
