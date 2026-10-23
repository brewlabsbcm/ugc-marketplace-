'use client';

import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import styles from './admin.module.css';

type Tab = 'applications' | 'all';

/** Applications vs. All Creators, merged into one page with a real tab
 *  switch — same pattern as BriefTabs.tsx — instead of two separate nav
 *  items/routes. `?tab=all` lets a redirect (e.g. after archiving a
 *  creator from the edit page) land here already on the right tab. */
export default function CreatorsTabs({
  applications,
  allCreators,
}: {
  applications: ReactNode;
  allCreators: ReactNode;
}) {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<Tab>(searchParams.get('tab') === 'all' ? 'all' : 'applications');

  return (
    <div>
      <div className={styles.tabGroup} role="tablist" aria-label="Creators">
        <button
          type="button"
          role="tab"
          className={styles.tab}
          data-active={tab === 'applications'}
          aria-selected={tab === 'applications'}
          onClick={() => setTab('applications')}
        >
          Applications
        </button>
        <button
          type="button"
          role="tab"
          className={styles.tab}
          data-active={tab === 'all'}
          aria-selected={tab === 'all'}
          onClick={() => setTab('all')}
        >
          All Creators
        </button>
      </div>

      {tab === 'applications' ? applications : allCreators}
    </div>
  );
}
