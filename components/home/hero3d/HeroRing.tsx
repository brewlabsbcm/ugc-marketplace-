'use client';

import { useEffect, useRef, useState } from 'react';
import type { MotionValue } from 'motion/react';
import { reelPose } from '@/lib/hero3d/reelPose';
import { sceneForExpansion } from '@/lib/hero3d/sceneForExpansion';
import { REELS, SLOT_COUNT, type Reel } from './reels';
import HeroCard from './HeroCard';
import styles from './HeroRing.module.css';

const TWO_PI = Math.PI * 2;
const SLOT_ANGLES = Array.from({ length: SLOT_COUNT }, (_, k) => (k * TWO_PI) / SLOT_COUNT);

/** Radians/ms. Slow, deliberate — purely ambient once settled. */
const AUTO_SPIN_RATE = 0.00014;
/** Share of AUTO_SPIN_RATE kept while the cursor is over the carousel. */
const HOVER_SPIN_FACTOR = 0.15;
/** ms for the spin speed to ease most of the way between full and hover. */
const SPIN_EASE_MS = 350;
/** px probed either side of the cursor so the gap between two cards still
 *  counts as hovering the carousel. */
const HOVER_GAP_PX = 60;
/** While the page is scrolling (and this long after), hover isn't
 *  re-evaluated — the ring sliding out from under a still cursor isn't
 *  the visitor moving off it, and shouldn't speed it back up. */
const SCROLL_HOVER_HOLD_MS = 250;
/** Wheel events closer together than this are one gesture; a gesture's
 *  axis is decided by its first event and kept for the whole gesture. */
const WHEEL_GESTURE_GAP_MS = 160;
/** A wheel gesture only turns the ring if it starts clearly sideways. */
const WHEEL_SIDEWAYS_RATIO = 1.5;
/** Radians per pixel of drag. */
const DRAG_SENSITIVITY = 0.0062;
/** Radians per horizontal wheel-delta unit (trackpad sideways swipe). */
const WHEEL_SENSITIVITY = 0.0035;
/** px of horizontal movement before a press becomes a drag — below this
 *  it's still a click on the card's link. */
const DRAG_THRESHOLD = 6;
const SPRING_STIFFNESS = 90;
const SPRING_DAMPING = 16;

/**
 * Every card faces inward, toward the ring's centre (yaw = its own angle),
 * so the cards a viewer actually sees are the ones around the far centre
 * (angle 0) — from outside-and-above during the loader, and from inside
 * the ring once expanded. Cards near ±π are showing their backs (hidden
 * by backface-visibility) or are behind the camera outright. "Facing the
 * camera" is therefore measured from 0, not from π.
 */
const FACING_WINDOW = (78 * Math.PI) / 180;

/** Swap zone: the back of the cylinder relative to the viewer, around π —
 *  behind the camera once expanded, back-facing before that. Nobody can
 *  see a card there, so that's where it changes reel. */
const BACK_ZONE = (TWO_PI / SLOT_COUNT) * 0.5;

function normalize(a: number): number {
  return ((a % TWO_PI) + TWO_PI) % TWO_PI;
}

function pickNextReelIndex(current: number): number {
  if (REELS.length <= 1) return 0;
  return (current + 1 + Math.floor(Math.random() * (REELS.length - 1))) % REELS.length;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

interface CachedPose {
  transform: string;
  opacity: string;
  visibility: string;
}

export default function HeroRing({
  formation,
  expansion,
  entranceDone,
  backdropVisible,
}: {
  formation: MotionValue<number>;
  expansion: MotionValue<number>;
  /** Until true, rotation stays at zero (reelPose's deal-order math needs
   *  each card at its bare resting angle) and input is ignored. */
  entranceDone: boolean;
  /** The loader's white page — sits under the ring, never over it, so the
   *  deal is visible on it; fades out at handoff while the ring keeps
   *  moving on top. */
  backdropVisible: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const cardElRefs = useRef<(HTMLDivElement | null)[]>(Array(SLOT_COUNT).fill(null));
  const videoElRefs = useRef<(HTMLVideoElement | null)[]>(Array(SLOT_COUNT).fill(null));
  const cachedPoses = useRef<(CachedPose | null)[]>(Array(SLOT_COUNT).fill(null));
  const playingSlots = useRef<boolean[]>(Array(SLOT_COUNT).fill(false));
  const wasNearBack = useRef<boolean[]>(Array(SLOT_COUNT).fill(false));
  const cachedRingVars = useRef<Record<string, string>>({});
  const entranceDoneRef = useRef(entranceDone);
  entranceDoneRef.current = entranceDone;

  const [slotReelIndex, setSlotReelIndex] = useState<number[]>(() =>
    Array.from({ length: SLOT_COUNT }, (_, i) => i % REELS.length)
  );
  const slotReelIndexRef = useRef(slotReelIndex);
  slotReelIndexRef.current = slotReelIndex;

  const recycle = (slot: number) => {
    const video = videoElRefs.current[slot];
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    playingSlots.current[slot] = false;
    setSlotReelIndex((prev) => {
      const next = prev.slice();
      next[slot] = pickNextReelIndex(prev[slot]);
      return next;
    });
  };

  const targetAngle = useRef(0);
  const visibleAngle = useRef(0);
  const angleVelocity = useRef(0);

  const pointerPos = useRef<{ x: number; y: number } | null>(null);
  const hoveringRing = useRef(false);
  const lastScrollAt = useRef(-Infinity);
  const spinFactor = useRef(1);
  const frameCount = useRef(0);
  const lastTs = useRef<number | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const ring = ringRef.current;
    if (!stage || !ring) return;

    let raf = 0;

    const writeVar = (el: HTMLElement, name: string, value: string) => {
      if (cachedRingVars.current[name] === value) return;
      cachedRingVars.current[name] = value;
      el.style.setProperty(name, value);
    };

    const tick = (ts: number) => {
      const dt = lastTs.current == null ? 16 : Math.min(ts - lastTs.current, 48);
      lastTs.current = ts;
      frameCount.current += 1;

      // Hover hit-test first: elementFromPoint reads layout, and reading
      // after this frame's writes would force a synchronous reflow.
      if (frameCount.current % 3 === 0 && ts - lastScrollAt.current > SCROLL_HOVER_HOLD_MS) {
        const hit = pointerPos.current ? document.elementFromPoint(pointerPos.current.x, pointerPos.current.y) : null;
        const hoveredCard = hit?.closest<HTMLElement>(`.${styles.card}`) ?? null;
        // "Over the carousel" = on a card, or in the gap beside one. Keying
        // it to the card under the cursor alone made the ring speed back up
        // every time a gap slid under a still cursor. Probing a little
        // either side bridges the gaps without reaching into empty space;
        // the headline/CTAs on top aren't in the stage, so they never count.
        let nearCard = hoveredCard !== null;
        if (!nearCard && pointerPos.current && hit && stage.contains(hit)) {
          const { x, y } = pointerPos.current;
          for (const dx of [-HOVER_GAP_PX, HOVER_GAP_PX]) {
            const probe = document.elementFromPoint(x + dx, y);
            if (probe?.closest(`.${styles.card}`)) {
              nearCard = true;
              break;
            }
          }
        }
        hoveringRing.current = nearCard;
        for (const el of cardElRefs.current) {
          if (!el) continue;
          const next = el === hoveredCard ? 'true' : 'false';
          if (el.dataset.hover !== next) el.dataset.hover = next;
        }
      }

      if (entranceDoneRef.current) {
        // Ease the speed toward its hover/no-hover target rather than
        // switching — the ring glides to a crawl and back up, never jerks.
        const targetFactor = hoveringRing.current ? HOVER_SPIN_FACTOR : 1;
        spinFactor.current += (targetFactor - spinFactor.current) * Math.min(1, dt / SPIN_EASE_MS);
        targetAngle.current += AUTO_SPIN_RATE * spinFactor.current * dt;
        const displacement = targetAngle.current - visibleAngle.current;
        const accel = displacement * SPRING_STIFFNESS - angleVelocity.current * SPRING_DAMPING;
        angleVelocity.current += accel * (dt / 1000);
        visibleAngle.current += angleVelocity.current * (dt / 1000);

        // Infinite spin without unbounded numbers: shift both by a whole
        // turn together — the spring's displacement is unchanged.
        if (Math.abs(visibleAngle.current) > TWO_PI) {
          const turns = Math.trunc(visibleAngle.current / TWO_PI) * TWO_PI;
          visibleAngle.current -= turns;
          targetAngle.current -= turns;
        }
      }

      const formationValue = formation.get();
      const scene = sceneForExpansion(expansion.get());

      writeVar(ring, '--ring-tilt', `${round2(scene.tilt)}deg`);
      writeVar(ring, '--ring-roll', `${round2(scene.roll)}deg`);
      writeVar(ring, '--ring-anchor-y', `${round2(scene.anchorY)}px`);
      writeVar(stage, '--ring-perspective', `${Math.round(scene.perspective)}px`);

      for (let i = 0; i < SLOT_COUNT; i++) {
        const effectiveAngle = SLOT_ANGLES[i] + visibleAngle.current;
        const pose = reelPose(effectiveAngle, formationValue, scene);

        const el = cardElRefs.current[i];
        if (el) {
          const transform = `translate3d(${round2(pose.x)}px, ${round2(pose.y)}px, ${round2(pose.z)}px) rotateY(${round2((pose.yaw * 180) / Math.PI)}deg) scale(${round2(pose.scale)})`;
          const opacity = `${round2(pose.appear)}`;
          const visibility = pose.appear > 0.003 && !pose.behindCamera ? 'visible' : 'hidden';
          const prev = cachedPoses.current[i];
          if (!prev || prev.transform !== transform) el.style.transform = transform;
          if (!prev || prev.opacity !== opacity) el.style.opacity = opacity;
          if (!prev || prev.visibility !== visibility) el.style.visibility = visibility;
          cachedPoses.current[i] = { transform, opacity, visibility };
        }

        const normalized = normalize(effectiveAngle);
        const distanceFromCentre = Math.min(normalized, TWO_PI - normalized);
        const facing = distanceFromCentre < FACING_WINDOW && !pose.behindCamera && pose.appear > 0.98;
        const video = videoElRefs.current[i];
        if (video && facing !== playingSlots.current[i]) {
          playingSlots.current[i] = facing;
          if (facing) {
            if (!video.getAttribute('src')) video.src = REELS[slotReelIndexRef.current[i]].video;
            video.play().catch(() => {});
          } else {
            video.pause();
          }
        }

        const nearBack = Math.abs(normalized - Math.PI) < BACK_ZONE;
        if (entranceDoneRef.current && nearBack && !wasNearBack.current[i]) recycle(i);
        wasNearBack.current[i] = nearBack;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formation, expansion]);

  // Input. Horizontal only: a horizontal drag/swipe or a sideways trackpad
  // wheel turns the ring; anything vertical is left to the browser so the
  // page always scrolls past the hero (touch-action: pan-y on the stage).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    // Incremental deltas, not "start + total offset": the rAF loop wraps
    // the angle by whole turns to keep it bounded, which would make an
    // absolute start angle jump mid-drag.
    let press: { pointerId: number; startX: number; lastX: number; dragging: boolean } | null = null;
    let suppressClick = false;

    const onPointerDown = (e: PointerEvent) => {
      suppressClick = false;
      press = { pointerId: e.pointerId, startX: e.clientX, lastX: e.clientX, dragging: false };
    };
    const onPointerMove = (e: PointerEvent) => {
      pointerPos.current = { x: e.clientX, y: e.clientY };
      if (!press || press.pointerId !== e.pointerId || !entranceDoneRef.current) return;
      if (!press.dragging && Math.abs(e.clientX - press.startX) > DRAG_THRESHOLD) {
        press.dragging = true;
        suppressClick = true;
        stage.setPointerCapture(e.pointerId);
      }
      if (press.dragging) targetAngle.current += (e.clientX - press.lastX) * DRAG_SENSITIVITY;
      press.lastX = e.clientX;
    };
    const onPointerEnd = (e: PointerEvent) => {
      if (press?.pointerId === e.pointerId) press = null;
    };
    const onClickCapture = (e: MouseEvent) => {
      // A drag that ended over a card shouldn't also open its link.
      if (suppressClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressClick = false;
      }
    };
    // A trackpad's two-finger vertical scroll carries small sideways
    // wobble; checking each event on its own let those wobbles (worst at
    // the momentum tail, where deltaY gets tiny) leak into the ring and
    // speed it up while someone was just scrolling the page. Locking the
    // axis per gesture means a vertical scroll never turns the ring.
    let gestureAxis: 'x' | 'y' | null = null;
    let lastWheelAt = -Infinity;
    const onWheel = (e: WheelEvent) => {
      if (!entranceDoneRef.current || e.ctrlKey) return;
      if (e.timeStamp - lastWheelAt > WHEEL_GESTURE_GAP_MS) {
        gestureAxis = Math.abs(e.deltaX) > Math.abs(e.deltaY) * WHEEL_SIDEWAYS_RATIO ? 'x' : 'y';
      }
      lastWheelAt = e.timeStamp;
      if (gestureAxis !== 'x') return;
      e.preventDefault();
      targetAngle.current += e.deltaX * WHEEL_SENSITIVITY;
    };
    const onScroll = () => {
      lastScrollAt.current = performance.now();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    const onLeave = () => {
      pointerPos.current = null;
    };

    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointerup', onPointerEnd);
    stage.addEventListener('pointercancel', onPointerEnd);
    stage.addEventListener('pointerleave', onLeave);
    stage.addEventListener('click', onClickCapture, true);
    stage.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerup', onPointerEnd);
      stage.removeEventListener('pointercancel', onPointerEnd);
      stage.removeEventListener('pointerleave', onLeave);
      stage.removeEventListener('click', onClickCapture, true);
      stage.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <div ref={stageRef} className={styles.stage} aria-label="Creator reels — drag or swipe sideways to turn">
      <div className={styles.whitePage} style={{ opacity: backdropVisible ? 1 : 0 }} aria-hidden="true" />
      <div ref={ringRef} className={styles.ring}>
        {slotReelIndex.map((reelIndex, i) => (
          <HeroCard
            key={i}
            reel={REELS[reelIndex] as Reel}
            cardRef={(el) => {
              cardElRefs.current[i] = el;
            }}
            videoRef={(el) => {
              videoElRefs.current[i] = el;
            }}
          />
        ))}
      </div>
    </div>
  );
}
