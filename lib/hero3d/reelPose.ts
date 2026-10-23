/**
 * Pure 3D pose math for one card on the hero cylinder. Everything the
 * scene animates — the loader's deal, the drag-driven spin, the expansion
 * from a small tilted ring into a full-bleed wall — resolves through
 * `reelPose`. No other place in the hero computes a card's position.
 *
 * Angle convention: radians (standard JS trig), measured so that 0 is the
 * far centre of the ring (z = -radius, deepest into the screen) and ±π is
 * the card nearest the camera (z = +radius). Slot k of 16 sits at rest at
 * k * (2π / 16).
 *
 * `angle` is always the card's CURRENT effective angle — its resting slot
 * angle plus whatever live ring rotation (the spring following a drag, or
 * the ring's own slow auto-spin) is active right now. Composing that
 * addition is the caller's job (the wall component owns slots and drag
 * state); this function only ever sees the resulting angle. The wall
 * keeps rotation at zero until formation reaches 1, so during the deal
 * `angle` equals each card's bare resting angle — which is what makes the
 * deal-order math below valid from only the three parameters this
 * function is allowed to take.
 */

export interface ReelScene {
  /** Ring radius in px at the current expansion. */
  radius: number;
  /** CSS perspective distance in px at the current expansion — also the
   *  depth at which a card would sit exactly at the camera's eye point. */
  perspective: number;
  /** Card scale at the current expansion. */
  scale: number;
}

export interface ReelPose {
  x: number;
  y: number;
  z: number;
  /** Radians. Apply as rotateY(yaw) so a card always faces the camera
   *  dead-on from wherever it sits, the way a photo carousel's cards do —
   *  not flush against the inside of the cylinder wall. */
  yaw: number;
  scale: number;
  /** 0..1. Opacity. Reaches 1 well before a card finishes swinging into
   *  place (see APPEAR_SPEEDUP) — a card should read as clearly visible
   *  while it's still audibly arriving, not finish fading in and moving
   *  at the same instant. */
  appear: number;
  /** True once this card's current depth has passed the camera's eye
   *  point (z >= scene.perspective). CSS 3D transforms flip a card
   *  inside out past that point, so the wall must hide it rather than
   *  render it — this is what the wall checks to do that. */
  behindCamera: boolean;
}

const TWO_PI = Math.PI * 2;

/** Wraps to [0, 2π). */
export function normalizeAngle(a: number): number {
  const wrapped = a % TWO_PI;
  return wrapped < 0 ? wrapped + TWO_PI : wrapped;
}

export function easeOutCubic(t: number): number {
  const clamped = t < 0 ? 0 : t > 1 ? 1 : t;
  return 1 - Math.pow(1 - clamped, 3);
}

function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

/** All cards start stacked here — the point nearest the camera — before
 *  formation deals them out to their own resting angle. */
export const FRONT_ANGLE = Math.PI;

/**
 * Fraction of the whole formation timeline any single card's own swing
 * takes. Cards' windows overlap on purpose — spread across 16 cards,
 * 1/16th each would make every individual swing far too quick to read as
 * a deal rather than a flicker. Lower it for a snappier deal, raise it
 * for a lazier fan; cardStart below is derived so every card still
 * reaches appear = 1 by formation = 1 regardless of this value.
 */
export const DEAL_CARD_SPAN = 0.3;

/** px. How far a not-yet-dealt card's radius is pulled in, scaled by how
 *  late its turn is — without this every undealt card sits at the exact
 *  same point and z-fights; this is what makes the wait look like one
 *  solid stack instead. */
const STACK_FLATTEN_PX = 24;

/** `appear` (opacity) reaches 1 at linear local progress 1/this value —
 *  deliberately faster than `dealt` (position) finishes easing in, so a
 *  card is clearly visible while it's still swinging into place rather
 *  than fading and moving to a stop at the same instant. */
const APPEAR_SPEEDUP = 2.5;

/**
 * angle, formation, scene -> x, y, z, yaw, scale, appear, behindCamera.
 *
 * Deal order and direction: every card sweeps the SAME way around the
 * ring during the deal — not the short way each, which would send half
 * the ring fanning out backwards from the front. `around` measures how
 * far a card's resting angle is from the front when walking one fixed
 * direction (increasing angle), which doubles as both its place in the
 * deal order and the arc it swings through to get there.
 */
export function reelPose(angle: number, formation: number, scene: ReelScene): ReelPose {
  const clampedFormation = clamp01(formation);

  const around = normalizeAngle(angle - FRONT_ANGLE);
  const orderFraction = around / TWO_PI;

  const cardStart = orderFraction * (1 - DEAL_CARD_SPAN);
  const linearProgress = clamp01((clampedFormation - cardStart) / DEAL_CARD_SPAN);
  const dealt = easeOutCubic(linearProgress);
  const appear = Math.min(1, linearProgress * APPEAR_SPEEDUP);

  const placed = FRONT_ANGLE + around * dealt;
  const radius = scene.radius - (1 - dealt) * orderFraction * STACK_FLATTEN_PX;

  const x = -Math.sin(placed) * radius;
  const z = -Math.cos(placed) * radius;

  return {
    x,
    y: 0,
    z,
    yaw: placed,
    scale: scene.scale,
    appear,
    behindCamera: z >= scene.perspective,
  };
}
