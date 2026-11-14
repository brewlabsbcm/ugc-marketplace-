'use client';

import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import Button from '@/components/shared/Button';
import Tabs from '@/components/shared/Tabs';
import { brandBriefPhase, brandBriefProgress } from '@/lib/nextStep';
import { brandBriefPath, ROUTES } from '@/lib/routes';
import { formatDate } from '@/lib/utils';
import type { BrandDashboardBrief } from '@/lib/data/brief';
import type { BrandApprovalView } from '@/lib/data/approvals';
import type { BriefMessage } from '@/lib/data/operations';
import styles from './BrandBriefList.module.css';

type Phase = 'all' | 'draft' | 'active' | 'with_bcn' | 'finished';

const PHASES: { key: Phase; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'In progress' },
  { key: 'with_bcn', label: 'With BCN' },
  { key: 'draft', label: 'Drafts' },
  { key: 'finished', label: 'Finished' },
];

/**
 * Every brief as one row: where it stands, how far it has got, when it's
 * due and whether anything is waiting on the brand. A row opens the
 * brief's own page. The filter is in the address (?show=), so Back keeps it.
 */
export default function BrandBriefList({
  briefs,
  approvals,
  messagesByBrief,
  show,
}: {
  briefs: BrandDashboardBrief[];
  approvals: BrandApprovalView[];
  messagesByBrief: Record<string, BriefMessage[]>;
  show: string;
}) {
  const phase = (PHASES.some((p) => p.key === show) ? show : 'all') as Phase;
  const rows = briefs.map((b) => ({ ...b, phase: brandBriefPhase(b.brief, b.shortlist), progress: brandBriefProgress(b.brief, b.shortlist) }));
  const count = (key: Phase) => (key === 'all' ? rows.length : rows.filter((r) => r.phase === key).length);
  const shown = phase === 'all' ? rows : rows.filter((r) => r.phase === phase);

  if (briefs.length === 0) {
    return (
      <div className={styles.empty}>
        <p className={styles.emptyTitle}>No briefs yet</p>
        <p>Tell BCN what you need: the product, who it’s for and when. We pick the creators.</p>
        <Button href={ROUTES.brand.createBrief}>Create a brief</Button>
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      {briefs.length > 1 && (
        <Tabs
          label="Show briefs"
          tabs={PHASES.filter((p) => p.key === 'all' || count(p.key) > 0).map((p) => ({
            label: p.label,
            href: p.key === 'all' ? ROUTES.brand.dashboard : `${ROUTES.brand.dashboard}?show=${p.key}`,
            active: phase === p.key,
            count: p.key === 'all' ? undefined : count(p.key),
          }))}
        />
      )}

      {shown.length === 0 ? (
        <p className={styles.none}>No briefs in this view.</p>
      ) : (
        <ul className={styles.list}>
          {shown.map(({ brief, progress, phase: p }) => {
            const waiting = approvals.filter((a) => a.briefId === brief.id && a.status === 'pending').length;
            const bcnWrote = messagesByBrief[brief.id]?.at(-1)?.author === 'bcn';
            const href = p === 'draft' ? `${brandBriefPath(brief.id)}/edit` : brandBriefPath(brief.id);
            return (
              <li key={brief.id}>
                <Link href={href} className={styles.row}>
                  <span className={styles.main}>
                    <span className={styles.title}>{brief.title}</span>
                    <span className={styles.status}>
                      {p === 'draft' ? (brief.returned_at ? 'BCN has questions. Update and send again.' : 'Draft, not sent yet') : progress.status}
                    </span>
                  </span>
                  <span className={styles.flags}>
                    {waiting > 0 && <span className={styles.flag}>{waiting} to approve</span>}
                    {bcnWrote && <span className={styles.flag}>New message</span>}
                  </span>
                  <span className={styles.meta}>
                    {brief.deadline ? `Due ${formatDate(brief.deadline)}` : `Created ${formatDate(brief.created_at)}`}
                  </span>
                  {p !== 'draft' && (
                    <span className={styles.progress} aria-label={`${Math.round(progress.fraction * 100)}% done`}>
                      <span className={styles.track}>
                        <span className={styles.fill} style={{ width: `${Math.round(progress.fraction * 100)}%` }} />
                      </span>
                    </span>
                  )}
                  <ChevronRight size={18} className={styles.chevron} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
