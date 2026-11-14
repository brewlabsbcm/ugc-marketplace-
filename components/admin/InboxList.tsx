'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ageLabel, INBOX_GROUPS, type RankedInboxItem } from '@/lib/inbox';
import { cx } from '@/lib/utils';
import styles from './admin.module.css';

/**
 * Admin's Inbox: every item waiting on BCN, overdue first, then oldest
 * (ranked in lib/inbox.ts). Filter by area or brand; each row opens the
 * exact brief and tab where it's dealt with, so nothing is acted on from
 * here by accident — the steps themselves still ask first.
 */
export default function InboxList({ items }: { items: RankedInboxItem[] }) {
  const [group, setGroup] = useState('all');
  const [brand, setBrand] = useState('all');
  const [overdueOnly, setOverdueOnly] = useState(false);

  const brands = useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of items) if (item.brandId && item.briefTitle) seen.set(item.brandId, item.brandName);
    return Array.from(seen.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [items]);

  const inGroup = (item: RankedInboxItem, key: string) =>
    key === 'all' || INBOX_GROUPS.find((g) => g.key === key)!.kinds.includes(item.kind);

  const visible = items.filter(
    (i) => inGroup(i, group) && (brand === 'all' || i.brandId === brand) && (!overdueOnly || i.overdueDays > 0)
  );
  const overdueCount = items.filter((i) => i.overdueDays > 0).length;

  if (items.length === 0) {
    return (
      <div className={styles.queueEmpty}>
        <p className={styles.name}>Nothing needs you right now.</p>
        <p className={styles.muted}>Applications, leads, requests, offers, agreements, scripts, videos and invoices are all caught up.</p>
      </div>
    );
  }

  return (
    <div>
      <div className={styles.queueHead}>
        <nav className={styles.filterTabs} aria-label="Inbox areas">
          {[{ key: 'all', label: 'All' }, ...INBOX_GROUPS].map((g) => {
            const count = items.filter((i) => inGroup(i, g.key)).length;
            if (g.key !== 'all' && count === 0) return null;
            return (
              <button
                key={g.key}
                type="button"
                className={cx(styles.filterTab, group === g.key && styles.filterTabActive)}
                aria-pressed={group === g.key}
                onClick={() => setGroup(g.key)}
              >
                {g.label}
                <span className={styles.filterCount}>{count}</span>
              </button>
            );
          })}
        </nav>
        <div className={`${styles.filterBar} u-mb-0`}>
          {overdueCount > 0 && (
            <label className={styles.pickerRow} style={{ gridTemplateColumns: 'auto auto' }}>
              <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
              <span>Overdue only ({overdueCount})</span>
            </label>
          )}
          <select className={styles.filterSelect} value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Brand">
            <option value="all">All brands</option>
            {brands.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {visible.length === 0 && <p className={styles.muted}>Nothing matches this filter.</p>}

      <div className={`${styles.card} u-p-0`}>
        {visible.map((item) => (
          <Link key={item.key} href={item.href} className={styles.inboxRow} data-overdue={item.overdueDays > 0}>
            <div className={styles.inboxMain}>
              <span className={styles.name}>{item.title}</span>
              <span className={styles.muted}>{[item.brandName, item.briefTitle].filter(Boolean).join(' · ')}</span>
              {item.detail && <span className={styles.inboxDetail}>{item.detail}</span>}
            </div>
            <div className={styles.inboxAge}>
              {item.overdueDays > 0 ? (
                <span className={styles.overdueBadge}>Overdue {ageLabel(item.overdueDays).toLowerCase()}</span>
              ) : (
                <span className={styles.muted}>{ageLabel(item.ageDays)}</span>
              )}
              <span className={styles.inboxOpen}>Open</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
