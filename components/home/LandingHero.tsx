'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import { cx } from '@/lib/utils';
import styles from './LandingHero.module.css';

/**
 * public/media/creators/<slug>.mp4 + <slug>.jpg — real BCM client work
 * (see the 2026-09-22 entry in DECISIONS.md), transcoded down from the
 * original drops (some multi-MB 1080p/HEVC exports): scaled to 480px wide,
 * H.264/yuv420p + a small mono AAC track (muted at rest, unmuted on hover
 * — see the video below), ~200KB-765KB each.
 */
const CREATOR_SLUGS = ['ugc1', 'ugc2', 'ugc3', 'ugc4', 'ugc5', 'ugc6'];

/**
 * Two identical halves back to back — the drift keyframe translates
 * exactly -50%, so the seam is invisible as long as both halves are byte-
 * identical. Each half repeats the 6 real slugs 3x rather than once: with
 * only 6 unique clips, a single un-repeated half is narrower than the
 * strip's own (unconstrained, full-hero-width) container on a wide
 * viewport, so the loop would reach the end of its content and visibly
 * run out into empty background before wrapping — repeating widens one
 * half comfortably past any realistic viewport width, independent of tile
 * size, so there's always strip content filling the row.
 */
const STRIP_HALF = [...CREATOR_SLUGS, ...CREATOR_SLUGS, ...CREATOR_SLUGS];
const TILES = [...STRIP_HALF, ...STRIP_HALF];

export default function LandingHero({ ready }: { ready: boolean }) {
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

  return (
    <section className={styles.hero}>
      <div className={styles.hwrap}>
        <div className={styles.heyebrow}>
          <span className={styles.lead}>For creators</span>
          <span>Applications open</span>
        </div>

        <h1 className={styles.big}>
          <span className={styles.line}>Shoot.</span>
          <span className={styles.line}>Get paid.</span>
          <span className={cx(styles.line, styles.stroke)}>Skip the rest.</span>
        </h1>

        <div className={cx(styles.hfoot, ready && styles.hfootReady)}>
          <p>We bring the brands, the brief and the money. You bring the camera.</p>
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

      <div className={cx(styles.striprow, ready && styles.striprowReady)}>
        <div className={styles.strip}>
          {TILES.map((slug, i) => (
            <video
              // Index, not slug — both halves of the strip render the same
              // slugs, and React needs distinct keys across the full list
              // for the -50% drift loop's duplicate tiles.
              key={i}
              className={styles.tile}
              poster={`/media/creators/${slug}.jpg`}
              src={`/media/creators/${slug}.mp4`}
              muted
              loop
              playsInline
              preload="auto"
              // At rest every tile just shows its poster frame, muted and
              // paused — nothing plays or makes sound until that specific
              // tile is hovered, and unmuting only happens here, inside a
              // real user-gesture handler, which is what lets browsers
              // allow audio at all. `currentTarget` (not a ref) is enough
              // since each handler only ever touches the one <video> it's
              // actually attached to. `.play()` returns a promise that
              // rejects if the hover ends before playback actually starts;
              // swallowed on purpose; an unhandled rejection here is
              // exactly what was surfacing as Next's dev overlay error
              // earlier this session.
              onMouseEnter={(e) => {
                e.currentTarget.muted = false;
                e.currentTarget.play().catch(() => {});
              }}
              onMouseLeave={(e) => {
                e.currentTarget.pause();
                e.currentTarget.muted = true;
                e.currentTarget.currentTime = 0;
              }}
            />
          ))}
        </div>
      </div>

      <div className={styles.cue}>
        <i />
        Scroll
      </div>
    </section>
  );
}
