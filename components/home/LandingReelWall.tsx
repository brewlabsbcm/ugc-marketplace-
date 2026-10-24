'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import { ROUTES } from '@/lib/routes';
import { cx } from '@/lib/utils';
import { pickSource, type Reel } from './hero3d/reels';
import landing from './landing.module.css';
import styles from './LandingReelWall.module.css';

const COLUMNS = 5;
const ROWS = 4;
/** Where the "your reel" card sits: the second column (visible at every
 *  width, the wall drops columns from the right), second row. */
const OPEN_SLOT = { column: 1, row: 1 };
/** How far each column travels across the wall's pass through the screen,
 *  in px at a 250px-wide column (desktop); narrower columns travel less,
 *  in proportion, so a column never drifts clear of the panel's edge.
 *  Neighbours run in opposite directions. */
const DRIFT = [300, -360, 420, -280, 340];
const DRIFT_COLUMN_WIDTH = 250;

/** Reel for a slot. The row shift keeps a clip that repeats (there are
 *  more slots than clips) out of the column it already appears in. */
function reelFor(reels: Reel[], column: number, row: number) {
  return reels[(row * COLUMNS + column + row) % reels.length];
}

/** One card: its poster at once (lazily, below the fold), its silent
 *  preview only while it is well on screen. */
function WallCard({ reel }: { reel: Reel }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || prefersReducedMotion()) return;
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
      { threshold: 0.5 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [reel]);

  return (
    <div className={styles.card}>
      {reel.poster && (
        // eslint-disable-next-line @next/next/no-img-element -- a plain lazy poster under the video, no resizing needed
        <img className={styles.media} src={reel.poster} alt="" loading="lazy" decoding="async" />
      )}
      <video ref={videoRef} className={styles.media} muted loop playsInline preload="none" />
    </div>
  );
}

/**
 * The creator view's closing wall: real reels from the roster in five
 * staggered columns on the hero's warm panel, neighbouring columns drifting
 * in opposite directions as the page scrolls past. One slot is left open,
 * for the reader's own reel.
 *
 * The drift is a transform per column written from one passive scroll
 * listener, attached only while the wall is on screen. Under reduced motion
 * nothing drifts and nothing plays; the posters stay.
 */
export default function LandingReelWall({ reels }: { reels: Reel[] }) {
  const wallRef = useRef<HTMLDivElement>(null);
  const columnRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const wall = wallRef.current;
    if (!wall || prefersReducedMotion()) return;

    let raf = 0;
    let scale = 1;
    const measure = () => {
      const width = columnRefs.current[0]?.offsetWidth ?? DRIFT_COLUMN_WIDTH;
      scale = Math.min(1, width / DRIFT_COLUMN_WIDTH);
    };
    const update = () => {
      raf = 0;
      const rect = wall.getBoundingClientRect();
      const vh = window.innerHeight;
      const progress = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
      columnRefs.current.forEach((column, i) => {
        if (column) column.style.transform = `translate3d(0, ${((progress - 0.5) * DRIFT[i] * scale).toFixed(1)}px, 0)`;
      });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
      } else {
        window.removeEventListener('scroll', onScroll);
      }
    });
    visibility.observe(wall);
    const resize = new ResizeObserver(() => {
      measure();
      onScroll();
    });
    resize.observe(wall);
    measure();
    update();

    return () => {
      visibility.disconnect();
      resize.disconnect();
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  if (reels.length === 0) return null;

  return (
    <section className={landing.section} aria-labelledby="wall-title">
      <div className={landing.shell}>
        <div className={styles.head}>
          <h2 id="wall-title" className={landing.title}>
            Shot on the roster.
          </h2>
          <p className={landing.note}>
            Real reels from real briefs, shot by creators on the network. There&rsquo;s a space on the wall for yours.
          </p>
        </div>

        <div ref={wallRef} className={styles.wall}>
          <div className={styles.track}>
            {Array.from({ length: COLUMNS }, (_, column) => (
              <div
                key={column}
                ref={(el) => {
                  columnRefs.current[column] = el;
                }}
                className={cx(styles.column, column % 2 === 1 && styles.offset)}
              >
                {Array.from({ length: ROWS }, (_, row) =>
                  column === OPEN_SLOT.column && row === OPEN_SLOT.row ? (
                    <Link key={row} href={ROUTES.becomeCreator} className={cx(styles.card, styles.open)}>
                      <span className={styles.openTitle}>Your reel, next.</span>
                      <span className={styles.openCta}>
                        Apply to the roster <span aria-hidden="true">→</span>
                      </span>
                    </Link>
                  ) : (
                    <WallCard key={row} reel={reelFor(reels, column, row)} />
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
