'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import { cx } from '@/lib/utils';
import styles from './LandingHero.module.css';

/**
 * public/media/creators/<slug>.mp4 + <slug>.jpg — real BCN client work
 * (see the 2026-09-22 entry in DECISIONS.md), transcoded down from the
 * original drops (some multi-MB 1080p/HEVC exports): scaled to 480px wide,
 * H.264/yuv420p + a small mono AAC track (muted at rest, unmuted on hover
 * — see the video below), ~200KB-765KB each.
 */
const CREATOR_SLUGS = ['ugc1', 'ugc2', 'ugc3', 'ugc4', 'ugc5', 'ugc6'];

/**
 * Two identical halves back to back — the drift keyframe translates
 * exactly -50%, so the seam is invisible as long as both halves are byte-
 * identical. Each half repeats the 6 real slugs 2x rather than once: with
 * only 6 unique clips, a single un-repeated half is narrower than the
 * strip's own (unconstrained, full-hero-width) container on a wide
 * viewport, so the loop would reach the end of its content and visibly
 * run out into empty background before wrapping — repeating widens one
 * half past any realistic viewport width.
 *
 * This used to repeat 3x (36 tiles total) — cut to 2x (24 tiles) because
 * every tile is a real <video> element with its own hover/decode handling,
 * and 36 of them was measurably heavier for the browser to keep track of
 * than it needed to be, on top of the no-src-until-hover fix below.
 */
const STRIP_HALF = [...CREATOR_SLUGS, ...CREATOR_SLUGS];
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
              muted
              loop
              playsInline
              preload="none"
              // No `src` prop, on purpose — even preload="metadata" on all
              // 36 mounted tiles had every one of them making a network/
              // decode-init request at once, which is what was making a
              // real hover take minutes instead of milliseconds. With no
              // src, an idle tile costs exactly what an <img poster> would
              // (nothing video-specific); the src is only ever assigned to
              // the one tile actually being hovered, right here, so only
              // one decoder is ever spinning up at a time.
              onMouseEnter={(e) => {
                const video = e.currentTarget;
                if (!video.src) video.src = `/media/creators/${slug}.mp4`;
                video.muted = false;
                video.play().catch(() => {});
              }}
              onMouseLeave={(e) => {
                const video = e.currentTarget;
                video.pause();
                video.muted = true;
                video.removeAttribute('src');
                video.load();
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
