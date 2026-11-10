'use client';

import { useState, type ReactNode } from 'react';
import styles from './admin.module.css';

export type BriefTab = 'creators' | 'brief' | 'timeline' | 'messages';

/**
 * A brief's jobs, one tab each, in this order: the creators on it (the
 * campaign sheet, with adding more inside it), its activity, messages with
 * the brand, and the brief itself. The tab is kept
 * in the address (?tab=), so a refresh or a shared link lands on it.
 */
export default function BriefTabs({
  initialTab,
  tabs,
}: {
  initialTab: BriefTab;
  tabs: { key: BriefTab; label: string; badge?: number; content: ReactNode }[];
}) {
  const [tab, setTab] = useState<BriefTab>(initialTab);
  const pick = (key: BriefTab) => {
    setTab(key);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', key);
    window.history.replaceState(null, '', url);
  };

  return (
    <div>
      <div className={styles.tabGroup} role="tablist" aria-label="Brief">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            className={styles.tab}
            data-active={tab === t.key}
            aria-selected={tab === t.key}
            onClick={() => pick(t.key)}
          >
            {t.label}
            {t.badge ? (
              <span className={styles.tabBadge} aria-label={`${t.badge} need you`}>
                {t.badge}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      {tabs.find((t) => t.key === tab)?.content}
    </div>
  );
}
