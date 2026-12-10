'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { animate } from 'motion/react';
import { ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX, X } from '@/components/shared/glyphs';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import { setScrollLocked } from '@/components/motion/SmoothScroll';
import { cx } from '@/lib/utils';
import { pickSource, type Reel } from './reels';
import styles from './ReelPlayer.module.css';

export interface PlayerRequest {
  reelIndex: number;
  /** Where the card's own preview had got to, so the clip carries on
   *  rather than restarting. */
  startTime: number;
  /** The card's box on screen. The player grows out of it. */
  origin: DOMRect | null;
  /** The card's video, paused on the frame it was showing. Painted into
   *  the player first so it opens on that exact picture. */
  still: HTMLVideoElement | null;
}

/** Long, soft landing: fast off the card, settling slowly into place. */
const OPEN_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const CLOSE_EASE: [number, number, number, number] = [0.7, 0, 0.84, 0];
const OPEN_SECONDS = 0.7;
const CLOSE_SECONDS = 0.45;

function formatTime(seconds: number): string {
  const s = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

/** Translate and scale that put `frame` exactly over `rect`, with the
 *  frame's transform-origin at its top-left corner. */
function offsetTo(rect: DOMRect, frame: DOMRect) {
  return { x: rect.left - frame.left, y: rect.top - frame.top, scale: rect.width / frame.width };
}

/**
 * The hero's full-size player. Opens out of the card that was selected
 * (HeroRing has already glided it to the centre), plays with sound where
 * the browser allows it, and shrinks back into the same card on close.
 *
 * Keyboard: Space or K plays and pauses, M toggles sound, the arrow keys
 * move between reels, Escape closes. Focus stays inside while it is open
 * and returns to the card afterwards (HeroRing does that part).
 */
export default function ReelPlayer({
  reels,
  request,
  container,
  getOriginRect,
  onLift,
  onClosed,
}: {
  reels: Reel[];
  request: PlayerRequest;
  /** Rendered into the landing root, not body, so the theme tokens apply. */
  container: HTMLElement;
  /** The card's box at close time, to shrink back into. */
  getOriginRect: () => DOMRect | null;
  /** Hides the card while the player stands in for it. */
  onLift: (lifted: boolean) => void;
  onClosed: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const stillRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const seekRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  /** The frame's resting box, measured once before the opening flight. */
  const restingRect = useRef<DOMRect | null>(null);
  const closing = useRef(false);
  const seeking = useRef(false);

  const [index, setIndex] = useState(request.reelIndex);
  const indexRef = useRef(index);
  indexRef.current = index;
  const [ready, setReady] = useState(false);
  /** The full clip starts loading only once the opening flight has landed:
   *  spinning up a video decoder can stall the GPU for a few frames, and
   *  that must not happen mid-flight. The flight runs on the still. */
  const [landed, setLanded] = useState(false);
  /** The full clip is actually playing; until then the still (or poster)
   *  shows through. */
  const [videoShowing, setVideoShowing] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);

  const reel = reels[index];
  const count = reels.length;

  // Opening flight: from the card's box to the frame's own, starting on
  // the card's exact frame. All before first paint.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const backdrop = backdropRef.current;
    const canvas = stillRef.current;
    if (!frame || !backdrop) return;

    if (canvas && request.still) {
      const context = canvas.getContext('2d');
      canvas.width = request.still.videoWidth;
      canvas.height = request.still.videoHeight;
      context?.drawImage(request.still, 0, 0, canvas.width, canvas.height);
    }

    const rest = frame.getBoundingClientRect();
    restingRect.current = rest;
    onLift(true);

    if (prefersReducedMotion() || !request.origin) {
      backdrop.style.opacity = '1';
      setReady(true);
      setLanded(true);
      return;
    }

    const from = offsetTo(request.origin, rest);
    frame.style.transform = `translate(${from.x}px, ${from.y}px) scale(${from.scale})`;
    const backdropAnim = animate(backdrop, { opacity: [0, 1] }, { duration: 0.45, ease: 'easeOut' });
    const frameAnim = animate(
      frame,
      { x: [from.x, 0], y: [from.y, 0], scale: [from.scale, 1] },
      { duration: OPEN_SECONDS, ease: OPEN_EASE }
    );
    frameAnim.then(() => {
      setReady(true);
      setLanded(true);
    });
    return () => {
      backdropAnim.stop();
      frameAnim.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setScrollLocked(true);
    closeRef.current?.focus({ preventScroll: true });
    return () => setScrollLocked(false);
  }, []);

  // Start (or switch to) a clip: with sound when the browser allows it,
  // otherwise muted, and the sound button shows that honestly.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !reel || !landed) return;
    setVideoShowing(false);
    const src = pickSource(video, reel.full);
    if (!src) return;
    video.src = src;
    const startAt = index === request.reelIndex ? request.startTime : 0;
    const begin = () => {
      if (startAt > 0 && startAt < video.duration) video.currentTime = startAt;
      video.muted = false;
      video.play().catch(() => {
        video.muted = true;
        video.play().catch(() => {});
      });
    };
    video.addEventListener('loadedmetadata', begin, { once: true });
    return () => video.removeEventListener('loadedmetadata', begin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, landed]);

  // Seek bar and clock, written straight to the DOM: they change every
  // frame, which is no job for a React render.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const video = videoRef.current;
      const seek = seekRef.current;
      if (video && seek && !seeking.current) {
        const duration = Number.isFinite(video.duration) ? video.duration : 0;
        seek.max = String(duration || 1);
        seek.value = String(video.currentTime);
        seek.style.setProperty('--fill', duration ? `${(video.currentTime / duration) * 100}%` : '0%');
        if (timeRef.current) timeRef.current.textContent = `${formatTime(video.currentTime)} / ${formatTime(duration)}`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    setReady(false);
    videoRef.current?.pause();

    const finish = () => {
      onLift(false);
      onClosed();
    };

    const frame = frameRef.current;
    const backdrop = backdropRef.current;
    const rest = restingRect.current;
    if (!frame || !backdrop || !rest || prefersReducedMotion()) {
      finish();
      return;
    }

    // Back into the card only if it is still showing the same clip.
    const target = indexRef.current === request.reelIndex ? getOriginRect() : null;
    animate(backdrop, { opacity: 0 }, { duration: CLOSE_SECONDS, ease: 'easeIn' });
    if (target) {
      animate(frame, offsetTo(target, rest), { duration: CLOSE_SECONDS, ease: CLOSE_EASE }).then(finish);
    } else {
      animate(frame, { opacity: 0, scale: 0.94 }, { duration: CLOSE_SECONDS, ease: 'easeIn' }).then(finish);
    }
  }, [getOriginRect, onClosed, onLift, request.reelIndex]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }, []);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    // Unmuting is a gesture, so this play() is allowed even where the
    // first unmuted attempt was not.
    if (video.paused) video.play().catch(() => {});
  }, []);

  const step = useCallback(
    (direction: 1 | -1) => {
      if (count < 2) return;
      setIndex((i) => (i + direction + count) % count);
    },
    [count]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const onSeekBar = target === seekRef.current;
      const onButton = target?.tagName === 'BUTTON';

      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'k' || (e.key === ' ' && !onButton)) {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'm') {
        toggleMute();
      } else if (e.key === 'ArrowRight' && !onSeekBar) {
        step(1);
      } else if (e.key === 'ArrowLeft' && !onSeekBar) {
        step(-1);
      } else if (e.key === 'Tab' && dialogRef.current) {
        // Keep focus inside the player while it is open.
        const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button, input'));
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [close, step, toggleMute, togglePlay]);

  const onSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const value = Number(e.target.value);
    video.currentTime = value;
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    e.target.style.setProperty('--fill', duration ? `${(value / duration) * 100}%` : '0%');
  };

  if (!reel) return null;

  const showStill = index === request.reelIndex && request.still !== null;

  return createPortal(
    <div
      ref={dialogRef}
      className={cx(styles.overlay, ready && styles.ready)}
      role="dialog"
      aria-modal="true"
      aria-label={`${reel.label}, video player`}
      data-lenis-prevent
    >
      <div ref={backdropRef} className={styles.backdrop} onClick={close} aria-hidden="true" />

      <button ref={closeRef} type="button" className={cx(styles.close, styles.chrome)} onClick={close} aria-label="Close player">
        <X size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>

      <div className={styles.stack}>
        <div ref={frameRef} className={styles.frame}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {reel.poster && <img className={styles.layer} src={reel.poster} alt="" aria-hidden="true" />}
          <canvas ref={stillRef} className={cx(styles.layer, !showStill && styles.hidden)} aria-hidden="true" />
          <video
            ref={videoRef}
            className={cx(styles.layer, styles.video, videoShowing && styles.videoShowing)}
            playsInline
            loop
            preload="auto"
            onClick={togglePlay}
            onPlaying={() => setVideoShowing(true)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
          />

          <div className={cx(styles.controls, styles.chrome)}>
            <button type="button" className={styles.iconButton} onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? (
                <Pause size={18} strokeWidth={0} fill="currentColor" aria-hidden="true" />
              ) : (
                <Play size={18} strokeWidth={0} fill="currentColor" aria-hidden="true" />
              )}
            </button>
            <input
              ref={seekRef}
              type="range"
              className={styles.seek}
              min={0}
              step="any"
              defaultValue={0}
              aria-label="Seek"
              onChange={onSeek}
              onPointerDown={() => {
                seeking.current = true;
              }}
              onPointerUp={() => {
                seeking.current = false;
              }}
            />
            <span ref={timeRef} className={styles.time}>
              0:00 / 0:00
            </span>
            <button
              type="button"
              className={styles.iconButton}
              onClick={toggleMute}
              aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
            >
              {muted ? (
                <VolumeX size={18} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {count > 1 && (
          <div className={cx(styles.row, styles.chrome)}>
            <button type="button" className={styles.navButton} onClick={() => step(-1)} aria-label="Previous reel">
              <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <span className={styles.count} aria-live="polite">
              {index + 1} of {count}
            </span>
            <button type="button" className={styles.navButton} onClick={() => step(1)} aria-label="Next reel">
              <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>,
    container
  );
}
