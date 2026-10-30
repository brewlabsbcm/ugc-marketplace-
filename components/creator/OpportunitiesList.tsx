'use client';

import { useState } from 'react';
import Link from 'next/link';
import StatusPill from '@/components/shared/StatusPill';
import BrandAvatar from '@/components/shared/BrandAvatar';
import { CONTENT_FORMAT_LABELS } from '@/lib/schemas/brief';
import { PLATFORM_LABELS } from '@/lib/options';
import { ROUTES } from '@/lib/routes';
import { cx, formatDate, formatINR } from '@/lib/utils';
import type { OpportunityView } from '@/lib/data/opportunities';
import type { BriefApplicationStatus, ContentFormat, SocialPlatform } from '@/lib/types';
import styles from './OpportunitiesList.module.css';
import creatorStyles from './creator.module.css';

export type FindWorkTab = 'open' | 'applied';

const APPLICATION_LABEL: Record<BriefApplicationStatus, string> = {
  pending: 'Applied',
  shortlisted: 'Shortlisted',
  declined: 'Declined',
};

function OpportunityCard({ opportunity }: { opportunity: OpportunityView }) {
  return (
    <Link href={`${ROUTES.creator.opportunities}/${opportunity.briefId}`} className={styles.card}>
      <div className={styles.cardHead}>
        <div className={styles.brandRow}>
          <BrandAvatar name={opportunity.brandName} size={36} />
          <span className={styles.brandName}>{opportunity.brandName}</span>
        </div>
        {opportunity.applicationStatus && (
          <StatusPill status={opportunity.applicationStatus} label={APPLICATION_LABEL[opportunity.applicationStatus]} />
        )}
      </div>

      <h3 className={styles.title}>{opportunity.title}</h3>

      {opportunity.message && <p className={styles.intro}>{opportunity.message}</p>}

      {opportunity.deliverables && (
        <p className={styles.deliverables}>
          <strong>Deliverables:</strong> {opportunity.deliverables}
        </p>
      )}

      <div className={styles.badgeRow}>
        {opportunity.contentFormat?.map((f) => (
          <span key={f} className={styles.badge}>
            {CONTENT_FORMAT_LABELS[f]}
          </span>
        ))}
        {opportunity.requiredPlatform?.map((p) => (
          <span key={p} className={styles.badge}>
            {PLATFORM_LABELS[p]}
          </span>
        ))}
        {opportunity.deadline && <span className={styles.badge}>Due {formatDate(opportunity.deadline)}</span>}
        {opportunity.creatorPay !== null && (
          <span className={`${styles.badge} ${styles.badgePay}`}>{formatINR(opportunity.creatorPay)} per creator</span>
        )}
      </div>

      <div className={styles.cardFoot}>
        <span className={styles.viewLink}>{opportunity.applicationStatus ? 'View details' : 'See brief and apply'} &rarr;</span>
      </div>
    </Link>
  );
}

/** Two tabs, so a creator can tell what is still open to them from what
 *  they have already applied to. Each is its own URL (?tab=applied), so
 *  the back button from a brief lands on the tab it was opened from. */
export default function OpportunitiesList({
  opportunities,
  tab,
}: {
  opportunities: OpportunityView[];
  tab: FindWorkTab;
}) {
  const [platform, setPlatform] = useState('all');
  const [format, setFormat] = useState('all');
  const [minPay, setMinPay] = useState(0);
  const [due, setDue] = useState<'any' | 'week' | 'month'>('any');
  const [sort, setSort] = useState<'newest' | 'pay' | 'closing'>('newest');

  const open = opportunities.filter((o) => !o.applicationStatus);
  const applied = opportunities.filter((o) => o.applicationStatus);
  const inTab = tab === 'applied' ? applied : open;

  // Only offer the platforms and formats some brief actually asks for.
  const platforms = Array.from(new Set(opportunities.flatMap((o) => o.requiredPlatform ?? [])));
  const formats = Array.from(new Set(opportunities.flatMap((o) => o.contentFormat ?? [])));
  const today = new Date();
  const dueBy = (days: number) => new Date(today.getTime() + days * 86_400_000).toISOString().slice(0, 10);

  const shown = inTab
    .filter((o) => platform === 'all' || o.requiredPlatform?.includes(platform as SocialPlatform))
    .filter((o) => format === 'all' || o.contentFormat?.includes(format as ContentFormat))
    .filter((o) => minPay === 0 || (o.creatorPay ?? 0) >= minPay)
    .filter((o) => due === 'any' || (o.deadline !== null && o.deadline <= dueBy(due === 'week' ? 7 : 31)))
    .sort((a, b) => {
      if (sort === 'pay') return (b.creatorPay ?? -1) - (a.creatorPay ?? -1);
      if (sort === 'closing') return (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999');
      return 0;
    });
  const filtering = platform !== 'all' || format !== 'all' || minPay > 0 || due !== 'any';

  const tabs: { key: FindWorkTab; label: string; href: string; count: number }[] = [
    { key: 'open', label: 'Opportunities', href: ROUTES.creator.opportunities, count: open.length },
    { key: 'applied', label: 'Applied', href: `${ROUTES.creator.opportunities}?tab=applied`, count: applied.length },
  ];

  return (
    <div>
      <nav className={styles.tabs} aria-label="Find work">
        {tabs.map(({ key, label, href, count }) => (
          <Link
            key={key}
            href={href}
            className={cx(styles.tab, tab === key && styles.tabActive)}
            aria-current={tab === key ? 'page' : undefined}
          >
            {label} <span className={styles.tabCount}>{count}</span>
          </Link>
        ))}
      </nav>

      {inTab.length > 1 && (
        <div className={styles.filters}>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
            <option value="newest">Newest</option>
            <option value="pay">Highest pay</option>
            <option value="closing">Closing soon</option>
          </select>
          {platforms.length > 1 && (
            <select value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="Platform">
              <option value="all">Any platform</option>
              {platforms.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_LABELS[p]}
                </option>
              ))}
            </select>
          )}
          {formats.length > 1 && (
            <select value={format} onChange={(e) => setFormat(e.target.value)} aria-label="Format">
              <option value="all">Any format</option>
              {formats.map((f) => (
                <option key={f} value={f}>
                  {CONTENT_FORMAT_LABELS[f]}
                </option>
              ))}
            </select>
          )}
          <select value={minPay} onChange={(e) => setMinPay(Number(e.target.value))} aria-label="Pay">
            <option value={0}>Any pay</option>
            <option value={5000}>₹5,000+</option>
            <option value={10000}>₹10,000+</option>
            <option value={20000}>₹20,000+</option>
          </select>
          <select value={due} onChange={(e) => setDue(e.target.value as typeof due)} aria-label="Deadline">
            <option value="any">Any deadline</option>
            <option value="week">Due this week</option>
            <option value="month">Due this month</option>
          </select>
          {filtering && (
            <button
              type="button"
              className={styles.clearFilters}
              onClick={() => {
                setPlatform('all');
                setFormat('all');
                setMinPay(0);
                setDue('any');
              }}
            >
              Clear
            </button>
          )}
        </div>
      )}

      {inTab.length > 0 && shown.length === 0 ? (
        <p className={creatorStyles.groupHint}>No brief matches these filters. Try clearing one.</p>
      ) : shown.length === 0 ? (
        <p className={creatorStyles.groupHint}>
          {tab === 'applied'
            ? 'You have not applied to anything yet. Briefs you apply to move here, so you can see where each one stands.'
            : applied.length > 0
              ? 'You have applied to every open brief. New ones show up here as brands send them, so check back soon.'
              : 'No open briefs right now. New ones are posted here as brands send them, so check back soon.'}
        </p>
      ) : (
        <div className={styles.grid}>
          {shown.map((o) => (
            <OpportunityCard key={o.briefId} opportunity={o} />
          ))}
        </div>
      )}
    </div>
  );
}
