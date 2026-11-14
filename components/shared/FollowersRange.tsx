'use client';

import styles from './FollowersRange.module.css';

/** The stops on the slider: even steps for the eye, sensible bands for creators. */
export const FOLLOWER_STEPS = [0, 1_000, 5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000];
const LAST = FOLLOWER_STEPS.length - 1;

const k = (n: number) => (n >= 1_000_000 ? `${n / 1_000_000}M` : n >= 1_000 ? `${n / 1_000}K` : String(n));

export function followersLabel(min: number, max: number): string {
  if (min === 0 && max === LAST) return 'Any';
  if (max === LAST) return `${k(FOLLOWER_STEPS[min])}+`;
  if (min === 0) return `Up to ${k(FOLLOWER_STEPS[max])}`;
  return `${k(FOLLOWER_STEPS[min])} – ${k(FOLLOWER_STEPS[max])}`;
}

/** True if `followers` sits inside the band; the top stop has no upper limit. */
export function inFollowerBand(followers: number, min: number, max: number): boolean {
  return followers >= FOLLOWER_STEPS[min] && (max === LAST || followers <= FOLLOWER_STEPS[max]);
}

/**
 * Followers as a range with two handles, from 0 to 1M+, so "10K to 100K" is
 * one drag. Works with the keyboard (arrow keys move a handle a step).
 */
export default function FollowersRange({ min, max, onChange }: { min: number; max: number; onChange: (min: number, max: number) => void }) {
  return (
    <div className={styles.range}>
      <span className={styles.label}>
        Followers <b>{followersLabel(min, max)}</b>
      </span>
      <div className={styles.track}>
        <span className={styles.fill} style={{ left: `${(min / LAST) * 100}%`, right: `${100 - (max / LAST) * 100}%` }} />
        <input type="range" min={0} max={LAST} step={1} value={min} aria-label="Fewest followers" aria-valuetext={k(FOLLOWER_STEPS[min])} onChange={(e) => onChange(Math.min(Number(e.target.value), max - 1), max)} />
        <input type="range" min={0} max={LAST} step={1} value={max} aria-label="Most followers" aria-valuetext={max === LAST ? 'No limit' : k(FOLLOWER_STEPS[max])} onChange={(e) => onChange(min, Math.max(Number(e.target.value), min + 1))} />
      </div>
    </div>
  );
}
