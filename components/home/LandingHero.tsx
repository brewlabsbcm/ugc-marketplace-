'use client';

import { useRef } from 'react';
import { MousePointerClick } from 'lucide-react';
import { cx } from '@/lib/utils';
import HeroScene from './hero3d/HeroScene';
import type { Reel } from './hero3d/reels';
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
 * The reels get the frame to themselves; the words sit below it, never on
 * top of the footage. The frame is an empty box: HeroRing measures it and
 * closes the 3D stage in to it as the ring opens out of the loader. The
 * text is held back until `chromeReady`, which HeroScene fires partway
 * into that opening.
 */
export default function LandingHero({
  reels,
  chromeReady,
  onLoaderCleared,
  onChromeReady,
}: {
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
          <h1 className={styles.title}>Content that sounds like your customers.</h1>
          {reels.length > 0 && (
            <p className={styles.hint}>
              <MousePointerClick size={15} strokeWidth={1.75} aria-hidden="true" />
              Select any reel to watch it with sound
            </p>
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
