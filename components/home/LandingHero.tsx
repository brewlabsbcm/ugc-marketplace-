'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import { cx } from '@/lib/utils';
import styles from './LandingHero.module.css';

const PALETTE: [string, string][] = [
  ['#4A2A1B', '#150F0C'],
  ['#5C3722', '#160F0C'],
  ['#3E2A22', '#120C0A'],
  ['#6B4126', '#1B1210'],
  ['#33231C', '#0F0B09'],
  ['#7A5233', '#1A1210'],
  ['#2E1F19', '#100B09'],
  ['#553120', '#141010'],
];

const INITIALS = ['AR', 'RK', 'MS', 'TJ', 'AM', 'FQ', 'KD', 'IP', 'NV', 'SB'];

/** Two identical copies back to back — the drift keyframe translates exactly
 *  -50%, so the seam is invisible as long as this stays a perfect loop. */
const TILES = [...INITIALS, ...INITIALS];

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
          <span>104 on the roster</span>
        </div>

        <h1 className={styles.big}>
          <span className={styles.line}>
            <span className={cx(styles.riser, ready && styles.rise)}>Shoot.</span>
          </span>
          <span className={styles.line}>
            <span className={cx(styles.riser, ready && styles.rise)} style={{ transitionDelay: '0.1s' }}>
              Get paid.
            </span>
          </span>
          <span className={styles.line}>
            <span
              className={cx(styles.riser, ready && styles.rise, styles.stroke)}
              style={{ transitionDelay: '0.2s' }}
            >
              Skip the rest.
            </span>
          </span>
        </h1>

        <div className={cx(styles.hfoot, ready && styles.hfootReady)}>
          <p>We bring the brands, the brief and the money. You bring the camera.</p>
          <Link
            href={ROUTES.becomeCreator}
            data-cur="Apply"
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
          {TILES.map((initials, i) => {
            // Position within its half, not the global index — both halves
            // of the strip must render byte-identical so the -50% drift
            // loop has no seam.
            const [p1, p2] = PALETTE[(i % INITIALS.length) % PALETTE.length];
            return (
              <div key={i} className={styles.tile} style={{ background: `linear-gradient(155deg, ${p1}, ${p2})` }}>
                <b>{initials}</b>
              </div>
            );
          })}
        </div>
      </div>

      <div className={styles.cue}>
        <i />
        Scroll
      </div>
    </section>
  );
}
