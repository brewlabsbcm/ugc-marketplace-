'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import { cx } from '@/lib/utils';
import landing from './landing.module.css';
import styles from './LandingBrands.module.css';

interface Brand {
  name: string;
  file: string;
  /**
   * The background the artwork was made for. White wordmarks are made for
   * dark, navy-and-red ones for light. On the other theme the logo is
   * flipped in lightness with its hues kept (see .logo in the CSS), so it
   * stays readable and still in its own colours. `any` reads on both as is.
   */
  on: 'dark' | 'light' | 'any';
  /** Optical size correction for compact badge-style marks, which read
   *  small next to wide wordmarks at the same box size. */
  scale?: number;
}

/** From blackcoffee.media's own "Brands that trust us to drive growth"
 *  section, same order. Files in public/media/brands/ are those logos with
 *  their transparent padding trimmed, so every mark fills its box alike.
 *  `on` was measured from each file's pixels (mean lightness of the
 *  artwork), not guessed. */
const BRANDS: Brand[] = [
  { name: 'Diamond Soiree', file: 'diamond-soiree.png', on: 'light' },
  { name: 'Chatterbox', file: 'chatterbox.png', on: 'light', scale: 1.5 },
  { name: 'Zevar by Geeta', file: 'zevar-by-geeta.png', on: 'light' },
  { name: 'Zabella', file: 'zabella.png', on: 'dark' },
  { name: 'Safari Stitch', file: 'safari-stitch.png', on: 'dark', scale: 1.5 },
  { name: 'Gadgets Square', file: 'gadgets-square.png', on: 'light' },
  { name: 'Nirmooha', file: 'nirmooha.png', on: 'dark' },
  { name: 'Daamaira', file: 'daamaira.png', on: 'dark' },
  { name: 'Art and Forge', file: 'art-n-forge.png', on: 'dark' },
  { name: 'Healkin', file: 'healkin.png', on: 'light' },
  { name: 'Shhimmerz', file: 'shimmerz.png', on: 'any', scale: 1.5 },
  { name: 'Ricardo', file: 'ricardo.png', on: 'light' },
  { name: 'JSW One Homes', file: 'jsw.svg', on: 'light' },
  { name: 'Goofy Tails', file: 'goofy-tails.png', on: 'light', scale: 1.15 },
  { name: 'Ezra', file: 'ezra.png', on: 'light' },
  { name: 'Vivinia by Vidhi Mehra', file: 'vivinia.png', on: 'any', scale: 1.15 },
  { name: 'Arca', file: 'arca.png', on: 'dark' },
  { name: 'Breathe ESG', file: 'breathe-esg.png', on: 'light' },
  { name: 'fixmyscore', file: 'fms.png', on: 'light' },
  { name: 'Kalakaari Haath', file: 'kalakaari-haath.png', on: 'dark' },
  { name: 'SPJIMR', file: 'spjimr.png', on: 'light' },
  { name: 'Viacom18', file: 'viacom18.png', on: 'light' },
  { name: 'ARKS', file: 'arks.png', on: 'light', scale: 1.2 },
  { name: 'askNivi', file: 'asknivi.png', on: 'any', scale: 1.1 },
  { name: 'IPL', file: 'ipl.png', on: 'light', scale: 1.15 },
  { name: 'Chalo Bus', file: 'chalo-bus.png', on: 'dark', scale: 1.1 },
  { name: 'Virgio', file: 'virgio.png', on: 'dark', scale: 1.1 },
  { name: 'Smoor', file: 'smoor.png', on: 'any', scale: 1.3 },
  { name: 'Enech', file: 'enech.png', on: 'dark', scale: 1.15 },
  { name: 'Great Lakes Institute of Management', file: 'great-lakes-chennai.png', on: 'dark', scale: 1.15 },
  { name: 'Sploot', file: 'sploot.png', on: 'dark' },
  { name: 'ICICI', file: 'icici.png', on: 'light' },
  { name: 'Neowise', file: 'neowise.png', on: 'dark' },
  { name: 'Springster', file: 'springster.png', on: 'dark' },
  { name: 'Hyou Fine Jewelry', file: 'hyou-fine-jewelry.png', on: 'dark' },
  { name: 'Wellbeing Nutrition', file: 'wellbeing-nutrition.png', on: 'dark', scale: 1.5 },
  { name: 'Bill and Melinda Gates Foundation', file: 'bill-melinda-gates-foundation.png', on: 'dark' },
  { name: 'Fratelli Wines', file: 'fratelli-wines.png', on: 'dark', scale: 1.3 },
];

const CELLS = 12;
const SWAP_EVERY_MS = 2200;
/** The order cells take their turn in: scattered, so the grid never reads
 *  as a wave sweeping left to right. */
const CELL_ORDER = [0, 7, 3, 10, 5, 1, 8, 4, 11, 2, 9, 6];

function Logo({ brand }: { brand: Brand }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={styles.logo}
      src={`/media/brands/${brand.file}`}
      alt={brand.name}
      data-on={brand.on}
      loading="lazy"
      decoding="async"
      style={brand.scale ? { transform: `scale(${brand.scale})` } : undefined}
    />
  );
}

/**
 * Twelve cells, 38 brands. Every couple of seconds one cell cross-fades to
 * a brand that isn't on screen, so the whole list cycles through without a
 * marquee or a wall of 38 logos. It only runs while the grid is on screen
 * and the tab is visible. Under reduced motion nothing swaps: the full
 * list is laid out instead.
 */
export default function LandingBrands() {
  const gridRef = useRef<HTMLUListElement>(null);
  const [cells, setCells] = useState(() => BRANDS.slice(0, CELLS).map((_, i) => i));
  const cellsRef = useRef(cells);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShowAll(true);
      return;
    }
    const grid = gridRef.current;
    if (!grid) return;

    const waiting = BRANDS.slice(CELLS).map((_, i) => i + CELLS);
    let turn = 0;
    let timer: ReturnType<typeof setInterval> | undefined;
    let inView = false;

    const swap = () => {
      if (document.hidden) return;
      const cell = CELL_ORDER[turn % CELL_ORDER.length];
      turn += 1;
      const incoming = waiting.shift();
      if (incoming === undefined) return;
      const next = cellsRef.current.slice();
      waiting.push(next[cell]);
      next[cell] = incoming;
      cellsRef.current = next;
      setCells(next);
    };

    const sync = () => {
      if (inView && !timer) timer = setInterval(swap, SWAP_EVERY_MS);
      if (!inView && timer) {
        clearInterval(timer);
        timer = undefined;
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(grid);

    return () => {
      observer.disconnect();
      if (timer) clearInterval(timer);
    };
  }, []);

  const shown = showAll ? BRANDS.map((_, i) => i) : cells;

  return (
    <section id="brands" className={cx(landing.section, styles.brands)} aria-labelledby="brands-title">
      <div className={cx(landing.shell, styles.layout)}>
        <div className={styles.intro}>
          <h2 id="brands-title" className={styles.title}>
            Brands that trust us to drive growth
          </h2>
          <p className={landing.note}>A few of the teams we have worked with, from first launches to household names.</p>
        </div>

        <ul ref={gridRef} className={cx(styles.grid, showAll && styles.gridAll)}>
          {shown.map((brandIndex, cell) => (
            <li key={showAll ? brandIndex : cell} className={styles.cell}>
              <AnimatePresence initial={false}>
                <motion.span
                  key={brandIndex}
                  className={styles.slot}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Logo brand={BRANDS[brandIndex]} />
                </motion.span>
              </AnimatePresence>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
