'use client';

import { memo, useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { MotionValue } from 'motion/react';
import { reelPose } from '@/lib/hero3d/reelPose';
import { sceneForExpansion } from '@/lib/hero3d/sceneForExpansion';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import { SLOT_COUNT, pickSource, type Reel } from './reels';
import { initialAssignment, pickReel } from './assignReels';
import HeroCard from './HeroCard';
import ReelPlayer, { type PlayerRequest } from './ReelPlayer';
import styles from './HeroRing.module.css';

const TWO_PI = Math.PI * 2;
const SLOT_ANGLES = Array.from({ length: SLOT_COUNT }, (_, k) => (k * TWO_PI) / SLOT_COUNT);

/** Radians/ms. Slow, deliberate — purely ambient once settled. */
const AUTO_SPIN_RATE = 0.00012;
/** ms for the spin speed to ease most of the way between moving and
 *  stopped. Hovering the ring stops it, so a reel can be picked without
 *  chasing it. */
const SPIN_EASE_MS = 420;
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
 *  it's still a click on the card. */
const DRAG_THRESHOLD = 6;
const SPRING_STIFFNESS = 90;
const SPRING_DAMPING = 16;
/** A selected card glides to the centre on a fixed-length ease, not the
 *  spring: no overshoot, so the player opens from exactly where it lands.
 *  Longer turns take a little longer, never more than about a second. */
const FOCUS_BASE_MS = 520;
const FOCUS_PER_RADIAN_MS = 160;
/** Starting a video spins up a decoder, which can hold the GPU for a frame
 *  or several. So cards start one at a time, centre first, this far apart,
 *  and only once the ring has finished opening: never a pile of decoders
 *  starting in the same frame as motion. */
const START_GAP_MS = 90;
/** Half a card's width in the ring's own units (the card is 270px wide
 *  before scaling), for the on-screen test. */
const CARD_HALF_WIDTH = 135;

/**
 * Every card faces inward, toward the ring's centre (yaw = its own angle),
 * so the cards a viewer actually sees are the ones around the far centre
 * (angle 0) — from outside-and-above during the loader, and from inside
 * the ring once expanded. Past about 90° from there a card shows its back
 * (hidden by backface-visibility) or is behind the camera outright.
 * "Facing the camera" is therefore measured from 0, not from π. Whether a
 * facing card is actually inside the frame is a separate, exact test.
 */
const FACING_WINDOW = (88 * Math.PI) / 180;

/** Swap zone: the back of the cylinder relative to the viewer, around π —
 *  behind the camera once expanded, back-facing before that. Nobody can
 *  see a card there, so that's where it changes reel. */
const BACK_ZONE = (TWO_PI / SLOT_COUNT) * 0.5;

function normalize(a: number): number {
  return ((a % TWO_PI) + TWO_PI) % TWO_PI;
}

/** Wraps to (-π, π]: the shortest turn that brings `a` back to 0. */
function shortestTurn(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

interface CachedPose {
  transform: string;
  opacity: string;
  visibility: string;
}

/** The frame's box inside the stage, in px from each edge. */
interface FrameBox {
  width: number;
  height: number;
  top: number;
  right: number;
  bottom: number;
  left: number;
  radius: number;
}

type OpenPlayer = PlayerRequest & { slot: number; container: HTMLElement };

/** Memoised: the loader re-renders HeroScene on every asset it counts, and
 *  none of that concerns the ring. */
export default memo(HeroRing);

function HeroRing({
  reels,
  frameRef,
  formation,
  expansion,
  entranceDone,
  backdropVisible,
}: {
  reels: Reel[];
  /** Where the settled ring lives. The stage fills the whole hero so the
   *  loader's deal is centred on screen; as the ring opens, the stage's
   *  clip closes in to this box and the ring's centre moves to its centre. */
  frameRef: RefObject<HTMLDivElement | null>;
  formation: MotionValue<number>;
  expansion: MotionValue<number>;
  /** Until true, rotation stays at zero (reelPose's deal-order math needs
   *  each card at its bare resting angle) and input is ignored. */
  entranceDone: boolean;
  /** The loader's page — sits under the ring, never over it, so the deal
   *  is visible on it; fades out at handoff while the ring keeps moving on
   *  top. */
  backdropVisible: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const cardElRefs = useRef<(HTMLDivElement | null)[]>(Array(SLOT_COUNT).fill(null));
  const buttonElRefs = useRef<(HTMLButtonElement | null)[]>(Array(SLOT_COUNT).fill(null));
  const videoElRefs = useRef<(HTMLVideoElement | null)[]>(Array(SLOT_COUNT).fill(null));
  const cachedPoses = useRef<(CachedPose | null)[]>(Array(SLOT_COUNT).fill(null));
  const playingSlots = useRef<boolean[]>(Array(SLOT_COUNT).fill(false));
  /** False once the frame has scrolled off screen: its previews pause, so
   *  the page further down (the creator reel wall) has the decoders. */
  const frameOnScreen = useRef(true);
  const wasNearBack = useRef<boolean[]>(Array(SLOT_COUNT).fill(false));
  const cachedVars = useRef<Record<string, string>>({});
  const frameBox = useRef<FrameBox | null>(null);
  const entranceDoneRef = useRef(entranceDone);
  entranceDoneRef.current = entranceDone;
  const reelsRef = useRef(reels);
  reelsRef.current = reels;

  const [slotReelIndex, setSlotReelIndex] = useState<number[]>(() => initialAssignment(reels.length));
  const slotReelIndexRef = useRef(slotReelIndex);
  slotReelIndexRef.current = slotReelIndex;

  /** A card that was selected and is gliding to the centre. */
  const focusTween = useRef<{ slot: number; from: number; to: number; start: number; duration: number } | null>(null);
  /** True from a selection until the player closes: no auto-spin, no input. */
  const frozen = useRef(false);
  const [player, setPlayer] = useState<OpenPlayer | null>(null);
  const playerOpen = useRef(false);

  const recycle = (slot: number) => {
    const count = reelsRef.current.length;
    if (count <= 1) return;
    const video = videoElRefs.current[slot];
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    playingSlots.current[slot] = false;
    // Computed from the ref, not inside a state updater: React may run an
    // updater twice, and a random pick must happen once.
    const next = slotReelIndexRef.current.slice();
    next[slot] = pickReel(slot, next, count, true);
    slotReelIndexRef.current = next;
    setSlotReelIndex(next);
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

  const openPlayer = (slot: number) => {
    const stage = stageRef.current;
    const video = videoElRefs.current[slot];
    const card = cardElRefs.current[slot];
    playerOpen.current = true;
    setPlayer({
      slot,
      container: stage?.closest<HTMLElement>('[data-landing-root]') ?? document.body,
      reelIndex: slotReelIndexRef.current[slot],
      startTime: video?.currentTime ?? 0,
      origin: card?.getBoundingClientRect() ?? null,
      // The exact frame the card is showing, so the player opens on it
      // instead of a blank box while the full clip loads.
      still: video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA ? video : null,
    });
  };

  // Frame geometry: measured, never computed per frame.
  useEffect(() => {
    const stage = stageRef.current;
    const frame = frameRef.current;
    if (!stage || !frame) return;
    const measure = () => {
      const s = stage.getBoundingClientRect();
      const f = frame.getBoundingClientRect();
      frameBox.current = {
        width: s.width,
        height: s.height,
        top: f.top - s.top,
        right: s.right - f.right,
        bottom: s.bottom - f.bottom,
        left: f.left - s.left,
        radius: Number.parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 0,
      };
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(frame);
    const visibility = new IntersectionObserver(([entry]) => {
      frameOnScreen.current = entry.isIntersecting;
    });
    visibility.observe(frame);
    return () => {
      observer.disconnect();
      visibility.disconnect();
    };
  }, [frameRef]);

  useEffect(() => {
    const stage = stageRef.current;
    const ring = ringRef.current;
    if (!stage || !ring) return;

    let raf = 0;
    let lastStartAt = -Infinity;
    const reducedMotion = prefersReducedMotion();
    const visible = Array<boolean>(SLOT_COUNT).fill(false);
    const fromCentreOf = new Float64Array(SLOT_COUNT);

    const writeVar = (el: HTMLElement, name: string, value: string) => {
      if (cachedVars.current[name] === value) return;
      cachedVars.current[name] = value;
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
        // "Over the carousel" = on a card, or in the gap beside one.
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

      let openSlot: number | null = null;
      if (entranceDoneRef.current) {
        const tween = focusTween.current;
        if (tween) {
          const t = tween.duration ? Math.min(1, Math.max(0, (ts - tween.start) / tween.duration)) : 1;
          visibleAngle.current = tween.from + (tween.to - tween.from) * easeInOutCubic(t);
          targetAngle.current = visibleAngle.current;
          angleVelocity.current = 0;
          spinFactor.current = 0;
          if (t >= 1) {
            focusTween.current = null;
            openSlot = tween.slot;
          }
        } else {
          // Ease the speed toward its target rather than switching — the
          // ring glides to a stop and back up, never jerks. Reduced motion
          // keeps it still; it only turns when someone turns it.
          const targetFactor = frozen.current || reducedMotion || hoveringRing.current ? 0 : 1;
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
      }

      const formationValue = formation.get();
      const expansionValue = expansion.get();
      const scene = sceneForExpansion(expansionValue);

      // The stage closes in from the whole screen to the frame, and the
      // ring's centre travels from the screen's centre to the frame's.
      const box = frameBox.current;
      if (box) {
        const e = Math.min(1, Math.max(0, expansionValue));
        const centreX = box.width / 2 + ((box.left - box.right) / 2) * e;
        const centreY = box.height / 2 + ((box.top - box.bottom) / 2) * e;
        writeVar(stage, '--ring-x', `${round2(centreX)}px`);
        writeVar(stage, '--ring-y', `${round2(centreY)}px`);
        writeVar(
          stage,
          '--stage-clip',
          `inset(${round2(box.top * e)}px ${round2(box.right * e)}px ${round2(box.bottom * e)}px ${round2(box.left * e)}px round ${round2(box.radius * e)}px)`
        );
      }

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
        const fromCentre = Math.min(normalized, TWO_PI - normalized);
        const facing = fromCentre < FACING_WINDOW && !pose.behindCamera && pose.appear > 0.98;
        // On screen = the card's projected span overlaps the frame. Both of
        // its vertical edges are put through its own rotation (rotateY maps
        // (w, 0) to (w cos yaw, -w sin yaw)) and then CSS perspective, which
        // scales a point at depth z by p / (p - z). Edge cards are steeply
        // angled, so their inner edge reaches much further in than their
        // centre suggests. Cards past the frame's edge (most of them on a
        // phone) don't decode video nobody can see.
        let onScreen = facing;
        if (facing && box) {
          const p = scene.perspective;
          const half = CARD_HALF_WIDTH * pose.scale;
          const dx = half * Math.cos(pose.yaw);
          const dz = half * Math.sin(pose.yaw);
          const nearA = p - (pose.z - dz);
          const nearB = p - (pose.z + dz);
          if (nearA > 1 && nearB > 1) {
            const a = ((pose.x + dx) * p) / nearA;
            const b = ((pose.x - dx) * p) / nearB;
            const halfFrame = (box.width - box.left - box.right) / 2;
            onScreen = Math.min(a, b) < halfFrame && Math.max(a, b) > -halfFrame;
          }
        }
        visible[i] = onScreen;
        fromCentreOf[i] = fromCentre;

        const nearBack = Math.abs(normalized - Math.PI) < BACK_ZONE;
        if (entranceDoneRef.current && nearBack && !wasNearBack.current[i]) recycle(i);
        wasNearBack.current[i] = nearBack;
      }

      // Playback: every card on screen loops its silent preview, so the
      // wall is always moving. Nothing plays until the ring has finished
      // opening, nothing while the player is up (the clip being watched
      // has the stage to itself), and nothing once the frame is scrolled
      // off screen. Pausing is cheap and immediate; starting
      // is rationed, nearest the centre first (see START_GAP_MS).
      const canPlay =
        entranceDoneRef.current && !playerOpen.current && frameOnScreen.current && expansionValue >= 0.999;
      let next = -1;
      for (let i = 0; i < SLOT_COUNT; i++) {
        const shouldPlay = canPlay && visible[i];
        const video = videoElRefs.current[i];
        if (!video || shouldPlay === playingSlots.current[i]) continue;
        if (!shouldPlay) {
          playingSlots.current[i] = false;
          video.pause();
        } else if (next === -1 || fromCentreOf[i] < fromCentreOf[next]) {
          next = i;
        }
      }
      if (next !== -1 && ts - lastStartAt >= START_GAP_MS) {
        const video = videoElRefs.current[next];
        const reel = reelsRef.current[slotReelIndexRef.current[next]];
        if (video && reel) {
          lastStartAt = ts;
          playingSlots.current[next] = true;
          if (!video.getAttribute('src')) {
            const src = pickSource(video, reel.preview);
            if (src) video.src = src;
          }
          video.play().catch(() => {});
        }
      }

      // A selected card has landed in the centre: open the player from it.
      if (openSlot !== null) openPlayer(openSlot);

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formation, expansion]);

  /** Glides the ring the short way until this slot sits dead centre; the
   *  loop above opens the player the frame it lands. */
  const focusSlot = useCallback((slot: number) => {
    if (!entranceDoneRef.current || focusTween.current || playerOpen.current || !reelsRef.current.length) return;
    frozen.current = true;
    const from = visibleAngle.current;
    const to = from - shortestTurn(SLOT_ANGLES[slot] + from);
    const turn = Math.abs(to - from);
    const duration = prefersReducedMotion() || turn < 0.01 ? 0 : FOCUS_BASE_MS + FOCUS_PER_RADIAN_MS * turn;
    focusTween.current = { slot, from, to, start: performance.now(), duration };
  }, []);

  const playerSlot = player?.slot;

  /** The player stands in for the card while it is open: the card hides
   *  the moment the player is painted over it, and shows again the moment
   *  the player has shrunk back onto it. */
  const liftCard = useCallback(
    (lifted: boolean) => {
      if (playerSlot === undefined) return;
      const button = buttonElRefs.current[playerSlot];
      if (button) button.style.visibility = lifted ? 'hidden' : '';
    },
    [playerSlot]
  );

  const getOriginRect = useCallback(
    () => (playerSlot === undefined ? null : (cardElRefs.current[playerSlot]?.getBoundingClientRect() ?? null)),
    [playerSlot]
  );

  const closePlayer = useCallback(() => {
    playerOpen.current = false;
    frozen.current = false;
    setPlayer(null);
    if (playerSlot !== undefined) buttonElRefs.current[playerSlot]?.focus({ preventScroll: true });
  }, [playerSlot]);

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
      if (!press || press.pointerId !== e.pointerId || !entranceDoneRef.current || frozen.current) return;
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
      // A drag that ended over a card shouldn't also open it.
      if (suppressClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressClick = false;
      }
    };
    // A trackpad's two-finger vertical scroll carries small sideways
    // wobble; locking the axis per gesture means a vertical scroll never
    // turns the ring.
    let gestureAxis: 'x' | 'y' | null = null;
    let lastWheelAt = -Infinity;
    const onWheel = (e: WheelEvent) => {
      if (!entranceDoneRef.current || frozen.current || e.ctrlKey) return;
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
    <div
      ref={stageRef}
      className={styles.stage}
      role="group"
      aria-label="Creator reels. Drag or swipe sideways to turn the ring, select a reel to watch it."
    >
      <div className={styles.loaderPage} style={{ opacity: backdropVisible ? 1 : 0 }} aria-hidden="true" />
      <div ref={ringRef} className={styles.ring}>
        {reels.length > 0 &&
          slotReelIndex.map((reelIndex, i) => (
            <HeroCard
              key={i}
              slot={i}
              reel={reels[reelIndex]}
              onSelect={focusSlot}
              cardRef={(el) => {
                cardElRefs.current[i] = el;
              }}
              buttonRef={(el) => {
                buttonElRefs.current[i] = el;
              }}
              videoRef={(el) => {
                videoElRefs.current[i] = el;
              }}
            />
          ))}
      </div>

      {player && (
        <ReelPlayer
          reels={reels}
          request={player}
          container={player.container}
          getOriginRect={getOriginRect}
          onLift={liftCard}
          onClosed={closePlayer}
        />
      )}
    </div>
  );
}
