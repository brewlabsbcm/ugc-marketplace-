'use client';

import { useState } from 'react';
import Link from 'next/link';
import BrandAvatar from '@/components/shared/BrandAvatar';
import Button from '@/components/shared/Button';
import { CONTENT_FORMAT_LABELS } from '@/lib/schemas/brief';
import { PLATFORM_LABELS } from '@/lib/options';
import { workText } from '@/lib/pieces';
import { ROUTES } from '@/lib/routes';
import { cx, formatDate, formatINR } from '@/lib/utils';
import type { OpportunityView } from '@/lib/data/opportunities';
import type { BriefApplicationStatus, SocialPlatform } from '@/lib/types';
import styles from './OpportunitiesList.module.css';

export type FindWorkTab = 'open' | 'applied';

const PER_PAGE = 10;

const APPLICATION_LABEL: Record<BriefApplicationStatus, string> = {
  pending: 'Applied',
  shortlisted: 'Shortlisted',
  declined: 'Not selected',
};

/** One brief: who it is for, then what you make, when it is due and the budget. */
function Row({ opportunity: o }: { opportunity: OpportunityView }) {
  const formats = o.contentFormat?.map((f) => CONTENT_FORMAT_LABELS[f]).join(', ');
  const platforms = o.requiredPlatform?.map((p) => PLATFORM_LABELS[p]).join(', ');
  return (
    <li>
      <Link href={`${ROUTES.creator.opportunities}/${o.briefId}`} className={styles.row}>
        <span className={styles.main}>
          <BrandAvatar name={o.brandName} size={36} />
          <span className={styles.text}>
            <span className={styles.brand}>{o.brandName}</span>
            <span className={styles.title}>{o.title}</span>
            {o.message && <span className={styles.intro}>{o.message}</span>}
            {o.applicationStatus && <span className={styles.status}>{APPLICATION_LABEL[o.applicationStatus]}</span>}
          </span>
        </span>
        <span className={styles.fact}>
          <span className={styles.factLabel}>You make</span>
          {workText(o.work)}
          {(formats || platforms) && <span className={styles.factSub}>{[formats, platforms].filter(Boolean).join(' · ')}</span>}
        </span>
        <span className={styles.fact}>
          <span className={styles.factLabel}>Due</span>
          {o.deadline ? formatDate(o.deadline) : 'Flexible'}
        </span>
        <span className={cx(styles.fact, styles.factBudget)}>
          <span className={styles.factLabel}>Budget</span>
          {o.budget !== null ? <span className={styles.budget}>{formatINR(o.budget)}</span> : 'To be discussed'}
          {o.budget !== null && o.negotiable !== false && <span className={styles.factSub}>Negotiable</span>}
        </span>
      </Link>
    </li>
  );
}

/** Find work: briefs open to apply for, and the ones already applied to. Each
 *  tab is its own address (?tab=applied), so Back returns to the right one. */
export default function OpportunitiesList({
  opportunities,
  tab,
  waitingOffers = 0,
}: {
  opportunities: OpportunityView[];
  tab: FindWorkTab;
  /** Offers BCN has sent this creator that are waiting for an answer. */
  waitingOffers?: number;
}) {
  const [platform, setPlatform] = useState('all');
  const [sort, setSort] = useState<'newest' | 'budget' | 'due'>('newest');
  const [page, setPage] = useState(1);

  const open = opportunities.filter((o) => !o.applicationStatus);
  const applied = opportunities.filter((o) => o.applicationStatus);
  const inTab = tab === 'applied' ? applied : open;
  // Only the platforms some brief actually asks for.
  const platforms = Array.from(new Set(inTab.flatMap((o) => o.requiredPlatform ?? [])));

  const shown = inTab
    .filter((o) => platform === 'all' || o.requiredPlatform?.includes(platform as SocialPlatform))
    .sort((a, b) => {
      if (sort === 'budget') return (b.budget ?? -1) - (a.budget ?? -1);
      if (sort === 'due') return (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999');
      return 0;
    });
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const current = Math.min(page, pages);
  const rows = shown.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const change = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const tabs: { key: FindWorkTab; label: string; href: string; count: number }[] = [
    { key: 'open', label: 'Open', href: ROUTES.creator.opportunities, count: open.length },
    { key: 'applied', label: 'Applied', href: `${ROUTES.creator.opportunities}?tab=applied`, count: applied.length },
  ];

  return (
    <div className={styles.page}>
      {waitingOffers > 0 && (
        <p className={styles.notice}>
          <span>{waitingOffers === 1 ? 'You have an offer to answer.' : `You have ${waitingOffers} offers to answer.`}</span>
          <Link href={ROUTES.creator.offers} className={styles.noticeLink}>
            See {waitingOffers === 1 ? 'the offer' : 'offers'}
          </Link>
        </p>
      )}

      <nav className={styles.tabs} aria-label="Find work">
        {tabs.map(({ key, label, href, count }) => (
          <Link key={key} href={href} className={cx(styles.tab, tab === key && styles.tabActive)} aria-current={tab === key ? 'page' : undefined}>
            {label} <span className={styles.tabCount}>{count}</span>
          </Link>
        ))}
      </nav>

      {inTab.length > 1 && (
        <div className={styles.filters}>
          <select value={sort} onChange={(e) => change(() => setSort(e.target.value as typeof sort))} aria-label="Sort">
            <option value="newest">Newest first</option>
            <option value="budget">Highest budget first</option>
            <option value="due">Due soonest first</option>
          </select>
          {platforms.length > 1 && (
            <select value={platform} onChange={(e) => change(() => setPlatform(e.target.value))} aria-label="Platform">
              <option value="all">All platforms</option>
              {platforms.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_LABELS[p]}
                </option>
              ))}
            </select>
          )}
          {platform !== 'all' && (
            <button type="button" className={styles.clear} onClick={() => change(() => setPlatform('all'))}>
              Clear
            </button>
          )}
        </div>
      )}

      {shown.length === 0 ? (
        <p className={styles.empty}>{inTab.length > 0 ? 'No briefs match.' : tab === 'applied' ? 'You have not applied to any briefs.' : 'No open briefs right now.'}</p>
      ) : (
        <>
          <div className={styles.head} aria-hidden="true">
            <span>Brief</span>
            <span>You make</span>
            <span>Due</span>
            <span>Budget</span>
          </div>
          <ol className={styles.list}>
            {rows.map((o) => (
              <Row key={o.briefId} opportunity={o} />
            ))}
          </ol>
          {pages > 1 && (
            <div className={styles.pager}>
              <span>
                {(current - 1) * PER_PAGE + 1} to {Math.min(shown.length, current * PER_PAGE)} of {shown.length}
              </span>
              <span className={styles.pagerButtons}>
                <Button variant="secondary" size="small" disabled={current === 1} onClick={() => setPage(current - 1)}>
                  Previous
                </Button>
                <Button variant="secondary" size="small" disabled={current === pages} onClick={() => setPage(current + 1)}>
                  Next
                </Button>
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
