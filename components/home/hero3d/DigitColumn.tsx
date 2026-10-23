'use client';

import { motion } from 'motion/react';
import styles from './HeroLoader.module.css';

const DIGITS = '0123456789'.split('');

/**
 * One column of the progress counter — a strip of 0-9, rolled so the
 * current digit shows through a 1em window. The strip is 10 cells tall,
 * so each step is 10% of its own height — sized in em, it scales with
 * the counter's font-size at every breakpoint.
 */
export default function DigitColumn({ digit }: { digit: number }) {
  return (
    <span className={styles.digitWindow} style={{ height: '1em' }}>
      <motion.span
        className={styles.digitStrip}
        initial={false}
        animate={{ y: `${-digit * 10}%` }}
        transition={{ type: 'spring', stiffness: 260, damping: 26, mass: 0.6 }}
      >
        {DIGITS.map((d) => (
          <span key={d} className={styles.digitCell} style={{ height: '1em' }}>
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}
