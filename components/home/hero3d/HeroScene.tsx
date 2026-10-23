'use client';

import { useEffect, useRef, useState } from 'react';
import { useMotionValue, animate } from 'motion/react';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import HeroLoader from './HeroLoader';
import HeroRing from './HeroRing';
import { REELS } from './reels';

const FORMATION_DURATION = 2.6; // seconds, linear — reelPose eases each card itself
const EXPANSION_DURATION = 1.9; // seconds
const EXPANSION_EASE: [number, number, number, number] = [0.5, 0, 0.15, 1];
/** Header, frame and headline start this far into the 1.9s expansion —
 *  overlapping it, not waiting for it. */
const CHROME_DELAY = 1.05;
/** Absolute ceiling on the entrance. Nobody is ever stuck on the loader. */
const HARD_SAFETY_MS = 7000;
const ASSET_TIMEOUT_MS = 5000;

/** Poster ("cover") preload. Image() is reliable even off-DOM. */
function loadCover(url: string, done: () => void): () => void {
  const img = new Image();
  img.onload = done;
  img.onerror = done;
  img.src = url;
  return () => {
    img.onload = null;
    img.onerror = null;
  };
}

/**
 * Video preview preload — fetches the actual bytes. A detached <video>'s
 * `loadeddata` event is unreliable (browsers deprioritise media that
 * isn't on the page, so it can simply never fire); a fetch always
 * settles, counts real bytes, and leaves the file in the HTTP cache so
 * the card's own <video> starts instantly when it turns to face you.
 */
function loadPreview(url: string, done: () => void): () => void {
  const controller = new AbortController();
  fetch(url, { signal: controller.signal })
    .then((res) => res.blob())
    .then(done, () => {
      if (!controller.signal.aborted) done();
    });
  return () => controller.abort();
}

/** Calls `done` exactly once — on load, on error, or after a timeout. */
function once(timeoutMs: number, start: (done: () => void) => () => void, onDone: () => void): () => void {
  let fired = false;
  const done = () => {
    if (fired) return;
    fired = true;
    clearTimeout(timer);
    onDone();
  };
  const timer = setTimeout(done, timeoutMs);
  const stop = start(done);
  return () => {
    clearTimeout(timer);
    if (!fired) stop();
  };
}

/**
 * Owns the two motion values that drive the whole scene and the gates
 * between them. The loader (HeroLoader) and the wall (HeroRing) are two
 * views of this same state — nothing is handed off or remounted.
 */
export default function HeroScene({
  intro = true,
  onLoaderCleared,
  onChromeReady,
}: {
  /** false: no loader, no deal — the wall is simply there, settled (the
   *  brand landing page). Same path prefers-reduced-motion takes. */
  intro?: boolean;
  /** Fires the instant the loader clears — the brand word's flight. */
  onLoaderCleared: () => void;
  /** Fires CHROME_DELAY into the expansion — header, frame, headline. */
  onChromeReady: () => void;
}) {
  // Without an intro, start fully formed and expanded so the very first
  // painted frame is already the settled wall — nothing to jump from.
  const formation = useMotionValue(intro ? 0 : 1);
  const expansion = useMotionValue(intro ? 0 : 1);
  const [entranceDone, setEntranceDone] = useState(!intro);
  const [loaderVisible, setLoaderVisible] = useState(intro);
  const [progress, setProgress] = useState(0);
  const skipRef = useRef<() => void>(() => {});

  useEffect(() => {
    let settled = false;
    let formed = false;
    let assetsReady = false;
    let chromeTimer: ReturnType<typeof setTimeout> | undefined;

    const unlockScroll = () => {
      document.body.style.overflow = '';
    };

    const settle = (instant: boolean) => {
      if (settled) return;
      settled = true;
      unlockScroll();

      // Same tick, on purpose: the white page fades, the brand word flies,
      // and the ring opens all at once — overlapped, never queued.
      setLoaderVisible(false);
      setEntranceDone(true);
      onLoaderCleared();

      if (instant) {
        formation.set(1);
        expansion.set(1);
        onChromeReady();
      } else {
        animate(expansion, 1, { duration: EXPANSION_DURATION, ease: EXPANSION_EASE });
        chromeTimer = setTimeout(onChromeReady, CHROME_DELAY * 1000);
      }
    };

    if (!intro || prefersReducedMotion()) {
      settle(true);
      return;
    }

    document.body.style.overflow = 'hidden';

    const tryReveal = () => {
      if (formed && assetsReady) settle(false);
    };

    const tasks = REELS.flatMap((reel) => [
      (done: () => void) => loadCover(reel.poster, done),
      (done: () => void) => loadPreview(reel.video, done),
    ]);
    let loaded = 0;
    const cleanups = tasks.map((start) =>
      once(ASSET_TIMEOUT_MS, start, () => {
        loaded += 1;
        setProgress(loaded / tasks.length);
        if (loaded === tasks.length) {
          assetsReady = true;
          tryReveal();
        }
      })
    );

    // The deal always runs its full length, so the loader never flashes
    // by on a fast connection; the reveal still waits for real assets.
    const formationAnim = animate(formation, 1, {
      duration: FORMATION_DURATION,
      ease: 'linear',
      onComplete: () => {
        formed = true;
        tryReveal();
      },
    });

    const skip = () => {
      formationAnim.stop();
      settle(true);
    };
    skipRef.current = skip;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') skip();
    };
    window.addEventListener('keydown', onKeyDown);

    const hardSafety = setTimeout(skip, HARD_SAFETY_MS);

    return () => {
      unlockScroll();
      window.removeEventListener('keydown', onKeyDown);
      formationAnim.stop();
      clearTimeout(hardSafety);
      if (chromeTimer) clearTimeout(chromeTimer);
      cleanups.forEach((fn) => fn());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <HeroRing
        formation={formation}
        expansion={expansion}
        entranceDone={entranceDone}
        backdropVisible={loaderVisible}
      />
      {intro && <HeroLoader progress={progress} visible={loaderVisible} onSkip={() => skipRef.current()} />}
    </>
  );
}
