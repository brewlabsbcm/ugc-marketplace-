'use client';

import { useEffect, useMemo, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import { cx } from '@/lib/utils';
import styles from './LandingStatement.module.css';

const STATEMENT =
  'You make the video. We find the brand, write the scope, argue about the rate, chase the client and pay you in fifteen days.';

/** Each word lights up as the paragraph crosses the middle of the
 *  viewport — driven by scroll position read directly in a rAF loop rather
 *  than React state, since this fires on every scroll frame. */
export default function LandingStatement() {
  const containerRef = useRef<HTMLParagraphElement>(null);
  const words = useMemo(() => STATEMENT.split(' '), []);
  const highlightFrom = words.length - 4;

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const container = containerRef.current;
    if (!container) return;

    const spans = Array.from(container.querySelectorAll<HTMLSpanElement>('[data-word]'));
    let raf = 0;

    const frame = () => {
      const r = container.getBoundingClientRect();
      const p = (innerHeight * 0.82 - r.top) / (r.height + innerHeight * 0.28);
      const lit = Math.round(Math.max(0, Math.min(1, p)) * spans.length);
      spans.forEach((span, i) => span.classList.toggle(styles.lit, i < lit));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <section className={styles.statement}>
      <p ref={containerRef}>
        {words.map((word, i) => (
          <span
            key={i}
            data-word
            className={cx(styles.word, i >= highlightFrom && styles.accent, prefersReducedMotion() && styles.lit)}
          >
            {word}{' '}
          </span>
        ))}
      </p>
    </section>
  );
}
