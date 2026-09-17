'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { REVEAL_ROOT_MARGIN, REVEAL_THRESHOLD, prefersReducedMotion } from '@/lib/animation/gsapConfig';
import styles from './LandingStatement.module.css';

const STATEMENT =
  'You make the video. We find the brand, write the scope, argue about the rate, chase the client and pay you in fifteen days.';

const ACCENT_WORD_COUNT = 4;

/**
 * Each line flips in (perspective rotateX, GSAP SplitText) the first time
 * this scrolls into view. Bounded and one-time — not the per-frame
 * getBoundingClientRect() scroll loop this section used to run, which was
 * removed outright on 2026-09-12 for cost ("nothing here runs on every
 * frame anymore"). SplitText measures once per split, the reveal tween
 * runs once, and it's done; nothing here ticks continuously.
 *
 * gsap.set(...) then gsap.to(...) on the observer firing, not gsap.from()
 * — .from() only hides the lines at the moment it's called, so between
 * the split running and the section actually scrolling into view the text
 * would render fully visible and then look like it's "un-revealing"
 * itself. Same set → observe → reveal shape LandingSteps already uses.
 */
export default function LandingStatement() {
  const pRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const p = pRef.current;
    if (!p || prefersReducedMotion()) return;

    gsap.registerPlugin(SplitText);

    let split: SplitText | null = null;
    let observer: IntersectionObserver | null = null;
    let revealed = false;

    const setup = () => {
      split?.revert();
      // No wordsClass/linesClass — split.words/split.lines (the JS arrays
      // SplitText returns) are how this selects them, not CSS classes.
      split = SplitText.create(p, { type: 'words, lines' });

      const words = split.words;
      words.slice(Math.max(0, words.length - ACCENT_WORD_COUNT)).forEach((word) => {
        word.classList.add(styles.accent);
      });

      // Only hide again pre-reveal — re-splitting on resize after the
      // reveal already played (see the listener below) must not re-hide
      // text that's meant to stay visible, since the observer below only
      // ever fires once.
      if (!revealed) {
        gsap.set(split.lines, { rotationX: -100, opacity: 0 });
      }
    };

    setup();

    observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || !split || revealed) return;
        revealed = true;
        gsap.to(split.lines, {
          rotationX: 0,
          opacity: 1,
          duration: 0.8,
          ease: 'power3.out',
          stagger: 0.25,
        });
        observer?.disconnect();
      },
      { threshold: REVEAL_THRESHOLD, rootMargin: REVEAL_ROOT_MARGIN }
    );
    observer.observe(p);

    window.addEventListener('resize', setup);

    return () => {
      window.removeEventListener('resize', setup);
      observer?.disconnect();
      split?.revert();
    };
  }, []);

  return (
    <section className={styles.statement}>
      <p ref={pRef}>{STATEMENT}</p>
    </section>
  );
}
