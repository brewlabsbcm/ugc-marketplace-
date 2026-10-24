'use client';

import { useRef } from 'react';
import { cx } from '@/lib/utils';
import HeroScene from './hero3d/HeroScene';
import type { Reel } from './hero3d/reels';
import type { LandingView } from './landingView';
import landing from './landing.module.css';
import styles from './LandingHero.module.css';

/** From the project's own records: roughly 100 creators managed before the
 *  platform existed (PROJECT_REPORT), the 38 client logos below, and the
 *  15-day creator pay cycle. */
const STATS = [
  { value: '100+', label: 'Creators on the roster' },
  { value: '38', label: 'Brands worked with' },
  { value: '15 days', label: 'To pay every creator' },
];

/**
 * The heading follows the view: the creator line by default, the brand
 * line on the Brand tab, both in the same stacked type with the last line
 * in the accent. The reels get the frame to themselves; the words sit below it, never on
 * top of the footage. The frame is an empty box: HeroRing measures it and
 * closes the 3D stage in to it as the ring opens out of the loader. The
 * text is held back until `chromeReady`, which HeroScene fires partway
 * into that opening.
 */
export default function LandingHero({
  view,
  reels,
  chromeReady,
  onLoaderCleared,
  onChromeReady,
}: {
  view: LandingView;
  reels: Reel[];
  chromeReady: boolean;
  onLoaderCleared: () => void;
  onChromeReady: () => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);

  return (
    <section id="top" className={styles.hero}>
      <HeroScene reels={reels} frameRef={frameRef} onLoaderCleared={onLoaderCleared} onChromeReady={onChromeReady} />
      <div ref={frameRef} className={cx(styles.frame, chromeReady && styles.frameReady)} aria-hidden="true" />

      <div className={cx(landing.shell, styles.intro, chromeReady && styles.introReady)}>
        <div className={styles.lead}>
          {view === 'brand' ? (
            <h1 className={styles.title}>
              <span className={styles.line}>Content that</span>
              <span className={styles.line}>sounds like</span>
              <span className={cx(styles.line, styles.accent)}>your customers.</span>
            </h1>
          ) : (
            <h1 className={styles.title}>
              <span className={styles.line}>Shoot.</span>
              <span className={styles.line}>Get paid.</span>
              <span className={cx(styles.line, styles.accent)}>Skip the rest.</span>
            </h1>
          )}
        </div>

        <dl className={styles.stats}>
          {STATS.map((stat) => (
            <div key={stat.label} className={styles.stat}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
