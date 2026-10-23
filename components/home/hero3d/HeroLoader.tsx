'use client';

import { motion } from 'motion/react';
import Wordmark from '../Wordmark';
import DigitColumn from './DigitColumn';
import { useScrambleText } from './useScrambleText';
import { BRAND_LAYOUT_ID } from './constants';
import { cx } from '@/lib/utils';
import landing from '../landing.module.css';
import headerStyles from '../LandingHeader.module.css';
import styles from './HeroLoader.module.css';

/**
 * The loader's UI chrome — brand word, skip button, counter, caption. The
 * loader page itself lives in HeroRing, under the cards. The brand word is
 * only mounted while the loader is up: the moment it unmounts, the
 * header's wordmark (same layoutId, see LandingHeader) mounts in the same
 * commit and Motion flies one into the other's position and size.
 */
export default function HeroLoader({
  progress,
  visible,
  onSkip,
}: {
  /** 0..1, real asset-load progress. */
  progress: number;
  visible: boolean;
  onSkip: () => void;
}) {
  const caption = useScrambleText('Loading reels', visible);
  const percent = Math.min(Math.round(progress * 100), 100);
  const digits = String(percent).padStart(3, '0').split('').map(Number);

  return (
    <div className={styles.overlay}>
      {/* Same bar layout and wordmark as the header, so the brand word sits
          exactly where the header's will — the flight is a clean handoff. */}
      {visible && (
        <div className={headerStyles.bar}>
          <div className={cx(landing.shell, headerStyles.inner)}>
            <motion.span layoutId={BRAND_LAYOUT_ID} className={headerStyles.logoSlot}>
              <Wordmark />
            </motion.span>
          </div>
        </div>
      )}

      <motion.div
        className={styles.chrome}
        initial={false}
        animate={{ opacity: visible ? 1 : 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        aria-hidden={!visible}
      >
        {visible && (
          <button type="button" className={styles.skip} onClick={onSkip}>
            Skip intro
          </button>
        )}

        <div className={styles.counterRow}>
          <p className={styles.caption}>{caption}</p>
          <div
            className={styles.counter}
            role="progressbar"
            aria-label="Loading reels"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            {digits.map((d, i) => (
              <DigitColumn key={i} digit={d} />
            ))}
            <span className={styles.percentSign}>%</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
