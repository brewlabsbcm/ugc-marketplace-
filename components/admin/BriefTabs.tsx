'use client';

import { useState, type ReactNode } from 'react';
import styles from './admin.module.css';

type Tab = 'brief' | 'actions' | 'timeline';

/** Brief details vs. everything that happens with the creators already on
 *  it — two different jobs, so they're two tabs, not one long scroll.
 *  `brief`/`actions` are pre-rendered elements the page builds (BriefForm /
 *  BriefActions) — this component only owns which one is showing. */
export default function BriefTabs({
  brief,
  actions,
  timeline,
  initialTab = 'brief',
  waitingCount = 0,
}: {
  brief: ReactNode;
  actions: ReactNode;
  /** Activity, notes and emails on the brief (BriefTimeline). */
  timeline: ReactNode;
  initialTab?: Tab;
  /** Find work applicants waiting on BCN, flagged on the Actions tab. */
  waitingCount?: number;
}) {
  const [tab, setTab] = useState<Tab>(initialTab);

  return (
    <div>
      <div className={styles.tabGroup} role="tablist" aria-label="Brief">
        <button
          type="button"
          role="tab"
          className={styles.tab}
          data-active={tab === 'brief'}
          aria-selected={tab === 'brief'}
          onClick={() => setTab('brief')}
        >
          Brief
        </button>
        <button
          type="button"
          role="tab"
          className={styles.tab}
          data-active={tab === 'actions'}
          aria-selected={tab === 'actions'}
          onClick={() => setTab('actions')}
        >
          Actions
          {waitingCount > 0 && (
            <span className={styles.tabBadge} aria-label={`${waitingCount} waiting`}>
              {waitingCount}
            </span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          className={styles.tab}
          data-active={tab === 'timeline'}
          aria-selected={tab === 'timeline'}
          onClick={() => setTab('timeline')}
        >
          Timeline
        </button>
      </div>

      {tab === 'brief' ? brief : tab === 'actions' ? actions : timeline}
    </div>
  );
}
