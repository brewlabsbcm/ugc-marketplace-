'use client';

import { useState, type ReactNode } from 'react';
import styles from './admin.module.css';

type Tab = 'brief' | 'actions';

/** Brief details vs. everything that happens with the creators already on
 *  it — two different jobs, so they're two tabs, not one long scroll.
 *  `brief`/`actions` are pre-rendered elements the page builds (BriefForm /
 *  BriefActions) — this component only owns which one is showing. */
export default function BriefTabs({ brief, actions }: { brief: ReactNode; actions: ReactNode }) {
  const [tab, setTab] = useState<Tab>('brief');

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
        </button>
      </div>

      {tab === 'brief' ? brief : actions}
    </div>
  );
}
