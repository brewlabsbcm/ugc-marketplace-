'use client';

import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import styles from './LandingLoader.module.css';

const SESSION_KEY = 'bcm_landing_loader_seen';
const DURATION = 1500;
const SAFETY_TIMEOUT = 4200;

/**
 * The numeric 00→100 counter that gates the landing page's first paint.
 * Same skip-on-repeat-visit and reduced-motion contract as the old
 * IntroOverlay: decided during the first render so it never flashes.
 */
export default function LandingLoader({ onComplete }: { onComplete: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const numRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const completedRef = useRef(false);

  const [visible] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !sessionStorage.getItem(SESSION_KEY) && !prefersReducedMotion();
  });

  useEffect(() => {
    const finish = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      sessionStorage.setItem(SESSION_KEY, '1');
      const root = rootRef.current;
      if (!root) {
        onComplete();
        return;
      }
      root.style.transform = 'translateY(-101%)';
      setTimeout(onComplete, 1050);
    };

    if (!visible) {
      sessionStorage.setItem(SESSION_KEY, '1');
      onComplete();
      return;
    }

    let raf = 0;
    let t0 = 0;
    const tick = (ts: number) => {
      if (!t0) t0 = ts;
      const p = Math.min((ts - t0) / DURATION, 1);
      const v = Math.round(100 * (1 - (1 - p) ** 2.2));
      if (numRef.current) numRef.current.textContent = String(v).padStart(2, '0');
      if (barRef.current) barRef.current.style.width = `${v}%`;
      if (p < 1) raf = requestAnimationFrame(tick);
      else setTimeout(finish, 180);
    };
    raf = requestAnimationFrame(tick);
    const safety = setTimeout(finish, SAFETY_TIMEOUT);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(safety);
    };
  }, [visible, onComplete]);

  if (!visible) return null;

  return (
    <div className={styles.loader} ref={rootRef}>
      <div className={styles.bar}>
        <div className={styles.fill} ref={barRef} />
      </div>
      <div className={styles.row}>
        <div className={styles.num} ref={numRef}>
          00
        </div>
        <div className={styles.tag}>BlackCoffee UGC — creator roster</div>
      </div>
    </div>
  );
}
