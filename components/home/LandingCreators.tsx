'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import { ROUTES } from '@/lib/routes';
import { cx } from '@/lib/utils';
import { pickSource, type Reel } from './hero3d/reels';
import landing from './landing.module.css';
import styles from './LandingCreators.module.css';

/** The creator journey, unchanged in substance from the previous landing
 *  page: same five steps, same promises (15-day pay, invoice us). */
const JOURNEY = [
  { title: 'You apply', text: 'Your handle, portfolio or links to your best work.' },
  { title: 'You go on the roster', text: 'Open briefs land here first. You decide which to chase.' },
  { title: 'A brief that fits lands', text: 'Only when the category, language and format are already yours.' },
  { title: 'You shoot, we hold the client', text: 'Scope, revisions and rights fixed before the camera comes out.' },
  { title: "You're paid in fifteen days", text: 'You invoice us, not the brand.' },
];

/** One real reel's silent preview, loaded and played only once it is on
 *  screen. Decorative: the hero is where reels are watched. Under reduced
 *  motion it stays on its poster. */
function CreatorReel({ reel }: { reel: Reel }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || prefersReducedMotion()) return;
    // Starts once it is well into view, not as it scrolls past the edge:
    // a video's first play spins up a decoder, and that shouldn't land on
    // a frame where someone is flicking through the page.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!video.getAttribute('src')) {
            const src = pickSource(video, reel.preview);
            if (src) video.src = src;
          }
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.6 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [reel]);

  return (
    <div className={styles.reel} aria-hidden="true">
      <video
        ref={videoRef}
        className={styles.reelVideo}
        poster={reel.poster ?? undefined}
        muted
        loop
        playsInline
        preload="none"
      />
    </div>
  );
}

export default function LandingCreators({ reel }: { reel: Reel | null }) {
  return (
    <section id="creators" className={cx(landing.section, styles.band)} aria-labelledby="creators-title">
      <div className={cx(landing.shell, styles.layout)}>
        <div className={styles.pitch}>
          <h2 id="creators-title" className={landing.title}>
            Creators, get paid to shoot.
          </h2>
          <p className={landing.lede}>
            Join a roster we vet by hand. We bring the brands and the briefs, hold the client, and pay you directly.
          </p>
          <div className={cx(landing.actions, styles.actions)}>
            <Link href={ROUTES.becomeCreator} className={cx(landing.button, landing.primary)}>
              Apply to join
            </Link>
            <Link href={ROUTES.login} className={cx(landing.button, landing.secondary)}>
              Creator log in
            </Link>
          </div>
          {reel && <CreatorReel reel={reel} />}
        </div>

        <ol className={styles.journey}>
          {JOURNEY.map((step, i) => (
            <li key={step.title} className={styles.step}>
              <span className={styles.number} aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <h3 className={styles.stepTitle}>{step.title}</h3>
                <p className={styles.stepText}>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
