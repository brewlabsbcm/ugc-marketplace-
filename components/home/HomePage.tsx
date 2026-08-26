'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import LandingLoader from './LandingLoader';
import LandingHeader from './LandingHeader';
import LandingHero from './LandingHero';
import LandingStatement from './LandingStatement';
import LandingSteps from './LandingSteps';
import LandingMarquee from './LandingMarquee';
import LandingFooter from './LandingFooter';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import styles from './HomePage.module.css';

/**
 * The full marketing landing page. Loader gates first paint, everything
 * else reads a single `ready` flag once it lifts. The custom cursor is one
 * delegated listener here rather than one per interactive element — any
 * descendant can opt in just by rendering a `data-cur="Label"` attribute.
 */
export default function HomePage() {
  const [ready, setReady] = useState(false);
  const mainRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const cursorLabelRef = useRef<HTMLSpanElement>(null);

  const onLoaderComplete = useCallback(() => setReady(true), []);

  // Custom cursor: follows the pointer, grows and shows a label over any
  // element carrying data-cur. Fine-pointer devices only.
  useEffect(() => {
    if (prefersReducedMotion() || !matchMedia('(pointer: fine)').matches) return;
    const cursor = cursorRef.current;
    const label = cursorLabelRef.current;
    if (!cursor || !label) return;

    let cx0 = innerWidth / 2;
    let cy0 = innerHeight / 2;
    let tx = cx0;
    let ty = cy0;
    let raf = 0;

    const onMove = (e: MouseEvent) => {
      tx = e.clientX;
      ty = e.clientY;
    };
    const loop = () => {
      cx0 += (tx - cx0) * 0.18;
      cy0 += (ty - cy0) * 0.18;
      cursor.style.transform = `translate3d(${cx0}px, ${cy0}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    addEventListener('mousemove', onMove);
    raf = requestAnimationFrame(loop);

    const onOver = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest<HTMLElement>('[data-cur]');
      if (!target) return;
      label.textContent = target.dataset.cur ?? '';
      cursor.classList.add(styles.on);
    };
    const onOut = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('[data-cur]')) cursor.classList.remove(styles.on);
    };
    document.addEventListener('mouseover', onOver);
    document.addEventListener('mouseout', onOut);

    return () => {
      removeEventListener('mousemove', onMove);
      cancelAnimationFrame(raf);
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('mouseout', onOut);
    };
  }, []);

  // A faint skew on the whole page, driven by scroll velocity.
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const main = mainRef.current;
    if (!main) return;

    let last = scrollY;
    let skew = 0;
    let raf = 0;

    const frame = () => {
      const now = scrollY;
      const d = now - last;
      last = now;
      skew += (Math.max(-3, Math.min(3, d * 0.16)) - skew) * 0.1;
      main.style.transform = `skewY(${skew.toFixed(3)}deg)`;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className={styles.root}>
      <LandingLoader onComplete={onLoaderComplete} />

      <div className={styles.grain} />
      <div className={styles.vignette} />
      <div className={styles.cursor} ref={cursorRef}>
        <div className={styles.dot}>
          <span ref={cursorLabelRef} />
        </div>
      </div>

      <div className={styles.skew} ref={mainRef}>
        <LandingHeader />
        <main>
          <LandingHero ready={ready} />
          <LandingStatement />
          <LandingSteps />
          <LandingMarquee />
        </main>
        <LandingFooter />
      </div>
    </div>
  );
}
