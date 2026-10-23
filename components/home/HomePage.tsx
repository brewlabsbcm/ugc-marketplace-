'use client';

import { useCallback, useState } from 'react';
import { LayoutGroup } from 'motion/react';
import LandingHeader from './LandingHeader';
import LandingHero from './LandingHero';
import LandingStatement from './LandingStatement';
import LandingSteps from './LandingSteps';
import LandingBrands from './LandingBrands';
import LandingFAQ from './LandingFAQ';
import LandingFooter from './LandingFooter';
import styles from './HomePage.module.css';

/**
 * The full marketing landing page. The loader and the hero are one 3D
 * scene (LandingHero → hero3d/HeroScene). Two signals come out of it:
 * `loaderCleared` (the brand word flies into the header's wordmark — the
 * LayoutGroup is what lets two components share that layoutId) and
 * `chromeReady` (header, headline and frame start, while the ring is
 * still settling).
 */
export default function HomePage() {
  const [loaderCleared, setLoaderCleared] = useState(false);
  const [chromeReady, setChromeReady] = useState(false);

  const onLoaderCleared = useCallback(() => setLoaderCleared(true), []);
  const onChromeReady = useCallback(() => setChromeReady(true), []);

  return (
    <LayoutGroup>
      <div className={styles.root}>
        <div className={styles.vignette} />

        <div>
          <LandingHeader active="creator" loaderCleared={loaderCleared} chromeReady={chromeReady} />
          <main>
            <LandingHero
              chromeReady={chromeReady}
              onLoaderCleared={onLoaderCleared}
              onChromeReady={onChromeReady}
            />
            <LandingStatement />
            <LandingSteps />
            <LandingBrands />
            <LandingFAQ />
          </main>
          <LandingFooter />
        </div>
      </div>
    </LayoutGroup>
  );
}
