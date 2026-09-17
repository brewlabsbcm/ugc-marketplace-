'use client';

import { useCallback, useState } from 'react';
import LandingLoader from './LandingLoader';
import LandingHeader from './LandingHeader';
import LandingHero from './LandingHero';
import LandingStatement from './LandingStatement';
import LandingSteps from './LandingSteps';
import LandingBrands from './LandingBrands';
import LandingFAQ from './LandingFAQ';
import LandingFooter from './LandingFooter';
import styles from './HomePage.module.css';

/**
 * The full marketing landing page. Loader gates first paint, everything
 * else reads a single `ready` flag once it lifts.
 *
 * Deliberately has no continuously-running animation of any kind — this
 * page used to run up to four perpetual rAF/CSS loops at once (a cursor
 * follower, a whole-page scroll-skew, a grain-texture overlay built on an
 * SVG turbulence filter, a per-frame word-highlight) and still felt laggy
 * after throttling each individually. Removed outright rather than tuned
 * further — see the 2026-09-12 entry in DECISIONS.md.
 */
export default function HomePage() {
  const [ready, setReady] = useState(false);

  const onLoaderComplete = useCallback(() => setReady(true), []);

  return (
    <div className={styles.root}>
      <LandingLoader onComplete={onLoaderComplete} />

      <div className={styles.vignette} />

      <div>
        <LandingHeader />
        <main>
          <LandingHero ready={ready} />
          <LandingStatement />
          <LandingSteps />
          <LandingBrands />
          <LandingFAQ />
        </main>
        <LandingFooter />
      </div>
    </div>
  );
}
