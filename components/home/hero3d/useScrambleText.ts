'use client';

import { useEffect, useState } from 'react';

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*+=';
const RESOLVE_MS = 700;

/**
 * Decodes `target` from random characters into itself, left to right, once
 * `active` goes true — a small flourish on the loader's caption, not a
 * perpetual flicker. Spaces resolve immediately (never show as noise), and
 * once every character is solved it just returns `target` verbatim.
 */
export function useScrambleText(target: string, active: boolean): string {
  const [text, setText] = useState(active ? target : '');

  useEffect(() => {
    if (!active) return;

    let raf = 0;
    let start = 0;

    const tick = (ts: number) => {
      if (!start) start = ts;
      const t = Math.min((ts - start) / RESOLVE_MS, 1);
      const solvedUpTo = Math.floor(t * target.length);

      let next = '';
      for (let i = 0; i < target.length; i++) {
        if (target[i] === ' ' || i < solvedUpTo) {
          next += target[i];
        } else {
          next += SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
        }
      }
      setText(next);

      if (t < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, target]);

  return text;
}
