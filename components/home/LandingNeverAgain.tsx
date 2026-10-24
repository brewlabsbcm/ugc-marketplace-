'use client';

import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import { cx } from '@/lib/utils';
import type { LandingView } from './landingView';
import landing from './landing.module.css';
import styles from './LandingNeverAgain.module.css';

type Copy = { eyebrow: string; lines: string[]; end: string };

/** Each view's copy. The brand lines are what LandingProcess says the team
 *  does instead: shortlist from the roster, write the script, ship the
 *  product, check every video, pay every creator. */
const COPY: Record<LandingView, Copy> = {
  creator: {
    eyebrow: 'On the roster, you never',
    lines: [
      'Chase an invoice.',
      'Haggle over your rate.',
      'Pitch brands in DMs.',
      'Argue about revisions.',
      'Wait months to get paid.',
    ],
    end: 'You just shoot.',
  },
  brand: {
    eyebrow: 'With us, you never',
    lines: [
      'Hunt for creators in DMs.',
      'Write the script yourself.',
      'Ship product to every creator.',
      'Check every draft yourself.',
      'Pay creators one by one.',
    ],
    end: 'You just approve.',
  },
};

/**
 * Straight under the hero, in both views: the chores we take away, each
 * struck through in orange as it scrolls into view, ending on what is
 * left. Under reduced motion every line arrives already struck.
 */
export default function LandingNeverAgain({ view }: { view: LandingView }) {
  const { eyebrow, lines, end } = COPY[view];
  const listRef = useRef<HTMLOListElement>(null);
  const [struck, setStruck] = useState<boolean[]>(() => lines.map(() => false));

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    if (prefersReducedMotion()) {
      setStruck(lines.map(() => true));
      return;
    }
    const items = [...list.children];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const i = items.indexOf(entry.target);
          setStruck((prev) => (prev[i] ? prev : prev.map((v, j) => (j === i ? true : v))));
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -40% 0px' }
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [lines]);

  return (
    <section className={landing.section} aria-labelledby="never-title">
      <div className={landing.shell}>
        <h2 id="never-title" className={styles.eyebrow}>
          {eyebrow}
        </h2>
        <ol ref={listRef} className={styles.never}>
          {lines.map((line, i) => (
            <li key={line} className={cx(styles.neverLine, struck[i] && styles.struck)}>
              <span className={styles.neverText}>{line}</span>
            </li>
          ))}
        </ol>
        <p className={styles.neverEnd}>{end}</p>
      </div>
    </section>
  );
}
