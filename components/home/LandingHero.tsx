'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import { cx } from '@/lib/utils';
import HeroScene from './hero3d/HeroScene';
import styles from './LandingHero.module.css';

/**
 * The hero section and the loader are one scene (HeroScene) filling this
 * section's background. The headline, eyebrow, copy and CTAs are held
 * back until `chromeReady`, which HeroScene fires partway into the ring's
 * expansion — so they arrive while the cards are still settling.
 */
export default function LandingHero({
  chromeReady,
  onLoaderCleared,
  onChromeReady,
}: {
  chromeReady: boolean;
  onLoaderCleared: () => void;
  onChromeReady: () => void;
}) {
  const ctaRef = useRef<HTMLAnchorElement>(null);

  const onCtaMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = ctaRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left - r.width / 2) * 0.22;
    const y = (e.clientY - r.top - r.height / 2) * 0.32;
    el.style.transition = '';
    el.style.transform = `translate(${x}px, ${y}px)`;
  };

  const onCtaLeave = () => {
    const el = ctaRef.current;
    if (!el) return;
    el.style.transition = 'transform .6s cubic-bezier(.19,1,.22,1)';
    el.style.transform = '';
  };

  const intro = cx(styles.intro, chromeReady && styles.introReady);

  return (
    <section className={styles.hero}>
      <HeroScene onLoaderCleared={onLoaderCleared} onChromeReady={onChromeReady} />

      <div className={styles.hwrap}>
        <div className={cx(styles.heyebrow, intro)}>
          <span className={styles.lead}>For creators</span>
          <span>Applications open</span>
        </div>

        <h1 className={cx(styles.big, intro)}>
          <span className={styles.line}>Shoot.</span>
          <span className={styles.line}>Get paid.</span>
          <span className={cx(styles.line, styles.stroke)}>Skip the rest.</span>
        </h1>

        <div className={cx(styles.hfoot, chromeReady && styles.hfootReady)}>
          <p>We bring the brands, the brief and the money. You bring the camera.</p>
          <div className={styles.ctaGroup}>
            <Link href={ROUTES.forBrands} className={styles.ctaSecondary}>
              <span>Work with us</span>
            </Link>
            <Link
              href={ROUTES.becomeCreator}
              className={styles.cta}
              ref={ctaRef}
              onMouseMove={onCtaMove}
              onMouseLeave={onCtaLeave}
            >
              <span>Apply to the roster</span>
              <span>&rarr;</span>
            </Link>
          </div>
        </div>
      </div>

      <div className={cx(styles.cue, intro)}>
        <i />
        Scroll
      </div>
    </section>
  );
}
