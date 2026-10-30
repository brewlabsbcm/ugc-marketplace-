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
  /** A second file drawn for the dark theme, for logos the lightness flip
   *  would spoil (ARKS: flipping turns its red signature pink). With it,
   *  `file` is shown as is on the light theme and this one on the dark. */
  fileOnDark?: string;
}

/** From blackcoffee.media's own "Brands that trust us to drive growth"
 *  section. The best-known names come first: the grid opens on the first
 *  twelve, and the first PINNED of them never rotate out. The rest keep the
 *  site's order. Files in public/media/brands/ are those logos with
 *  their transparent padding trimmed, so every mark fills its box alike.
 *  `on` was measured from each file's pixels (mean lightness of the
 *  artwork), not guessed. */
const BRANDS: Brand[] = [
  { name: 'Bill and Melinda Gates Foundation', file: 'bill-melinda-gates-foundation.png', on: 'dark' },
  { name: 'Viacom18', file: 'viacom18.png', on: 'light' },
  { name: 'ICICI', file: 'icici.png', on: 'light' },
  { name: 'JSW One Homes', file: 'jsw.svg', on: 'light' },
  { name: 'ARKS by Ranbir Kapoor', file: 'arks.png', on: 'light', fileOnDark: 'arks-on-dark.png' },
  { name: 'SPJIMR', file: 'spjimr.png', on: 'light' },
  { name: 'Wellbeing Nutrition', file: 'wellbeing-nutrition.png', on: 'dark', scale: 1.5 },
  { name: 'Smoor', file: 'smoor.png', on: 'any', scale: 1.3 },
  { name: 'Virgio', file: 'virgio.png', on: 'dark', scale: 1.1 },
  { name: 'Chalo Bus', file: 'chalo-bus.png', on: 'dark', scale: 1.1 },
  { name: 'Fratelli Wines', file: 'fratelli-wines.png', on: 'dark', scale: 1.3 },
  { name: 'Diamond Soiree', file: 'diamond-soiree.png', on: 'light' },
  { name: 'Chatterbox', file: 'chatterbox.png', on: 'light', scale: 1.5 },
  { name: 'Zevar by Geeta', file: 'zevar-by-geeta.png', on: 'light' },
  { name: 'Zabella', file: 'zabella.png', on: 'dark' },
  { name: 'The Safari Stitch', file: 'safari-stitch.png', on: 'dark', scale: 1.5 },
  { name: 'Neev by Vibhuti Kabra', file: 'neev-by-vibhuti-kabra.png', on: 'any' },
  { name: 'Blak Sand', file: 'blaksand.png', on: 'light', scale: 1.1 },
  { name: 'Zushii', file: 'zushii.png', on: 'light' },
  { name: 'Nirmooha', file: 'nirmooha.png', on: 'dark' },
  { name: 'Art and Forge', file: 'art-n-forge.png', on: 'dark' },
  { name: 'Shhimmerz', file: 'shimmerz.png', on: 'any', scale: 1.5 },
  { name: 'Ricardo', file: 'ricardo.png', on: 'light' },
  { name: 'Goofy Tails', file: 'goofy-tails.png', on: 'light', scale: 1.15 },
  { name: 'Ezra', file: 'ezra.png', on: 'light' },
  { name: 'Vivinia by Vidhi Mehra', file: 'vivinia.png', on: 'any', scale: 1.15 },
  { name: 'fixmyscore', file: 'fms.png', on: 'light' },
  { name: 'Kalakaari Haath', file: 'kalakaari-haath.png', on: 'dark' },
  { name: 'askNivi', file: 'asknivi.png', on: 'any', scale: 1.1 },
  { name: 'Enech', file: 'enech.png', on: 'dark', scale: 1.15 },
  { name: 'Sploot', file: 'sploot.png', on: 'dark' },
  { name: 'Neowise', file: 'neowise.png', on: 'dark' },
  { name: 'Springster', file: 'springster.png', on: 'dark' },
  { name: 'Hyou Fine Jewelry', file: 'hyou-fine-jewelry.png', on: 'dark' },
];

const CELLS = 12;
/** The first four brands (Gates Foundation, Viacom18, ICICI, JSW) never
 *  rotate out. Where they sit is shuffled on each visit (see scatter). */
const PINNED = 4;
/** Columns on the widest grid, used to keep pinned brands from bunching
 *  into one row. */
const ROW_LENGTH = 4;
const SWAP_EVERY_MS = 900;
/** The order cells take their turn in, pinned ones skipped: scattered, so
 *  the grid never reads as a wave sweeping left to right. */
const CELL_ORDER = [0, 7, 3, 10, 5, 1, 8, 4, 11, 2, 9, 6];

function shuffle<T>(items: T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The opening grid, shuffled: the pinned brands land in random cells, no
 *  more than two to a row, and the rest of the first twelve fill the
 *  others in random order. Returns the brand index for each cell and the
 *  cells that hold a pinned brand. */
function scatter() {
  const cellIndexes = Array.from({ length: CELLS }, (_, i) => i);
  let spots: number[];
  do {
    spots = shuffle(cellIndexes);
  } while (
    spots
      .slice(0, PINNED)
      .some(
        (spot, _, pinned) =>
          pinned.filter((other) => Math.floor(other / ROW_LENGTH) === Math.floor(spot / ROW_LENGTH)).length > 2
      )
  );
  const rest = shuffle(cellIndexes.slice(PINNED));
  const cells: number[] = Array(CELLS);
  spots.forEach((spot, i) => {
    cells[spot] = i < PINNED ? i : rest[i - PINNED];
  });
  return { cells, pinned: new Set(spots.slice(0, PINNED)) };
}

function Logo({ brand }: { brand: Brand }) {
  const style = brand.scale ? { transform: `scale(${brand.scale})` } : undefined;
  if (brand.fileOnDark) {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={cx(styles.logo, styles.forDark)}
          src={`/media/brands/${brand.fileOnDark}`}
          alt={brand.name}
          loading="lazy"
          decoding="async"
          style={style}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={cx(styles.logo, styles.forLight)}
          src={`/media/brands/${brand.file}`}
          alt={brand.name}
          loading="lazy"
          decoding="async"
          style={style}
        />
      </>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={styles.logo}
      src={`/media/brands/${brand.file}`}
      alt={brand.name}
      data-on={brand.on}
      loading="lazy"
      decoding="async"
      style={style}
    />
  );
}

/**
 * Twelve cells, 34 brands, opening on the best-known names in a shuffled
 * layout. Just under once a second one cell (never a pinned one)
 * cross-fades to a brand that isn't on screen, so the whole list cycles
 * through without a marquee or a wall of 34 logos. It only runs while the
 * grid is on screen and the tab is visible. Under reduced motion nothing
 * swaps: the full list is laid out instead.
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

    // Shuffled here, after hydration, so the server and client render the
    // same first frame. The grid sits below the hero, so the reshuffle has
    // happened before anyone scrolls to it.
    const layout = scatter();
    cellsRef.current = layout.cells;
    setCells(layout.cells);
    const order = CELL_ORDER.filter((cell) => !layout.pinned.has(cell));

    const waiting = BRANDS.slice(CELLS).map((_, i) => i + CELLS);
    let turn = 0;
    let timer: ReturnType<typeof setInterval> | undefined;
    let inView = false;

    const swap = () => {
      if (document.hidden) return;
      const cell = order[turn % order.length];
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
          <p className={landing.note}>
            A few of the teams we have worked with, from first launches to household names.
          </p>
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
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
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
