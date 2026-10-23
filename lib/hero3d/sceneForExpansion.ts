import type { ReelScene } from './reelPose';

/**
 * The ring-level camera geometry at a given point in the expansion
 * (0 = loader's small tilted ring, 1 = the full-bleed wall). `radius` and
 * `scale` feed reelPose per card (ReelScene); `tilt`, `roll` and
 * `perspective` are applied once, to the ring's own wrapper transform —
 * shared across every card, never recomputed per card (see HeroRing).
 */
export interface Camera extends ReelScene {
  /** Degrees. Camera pitch — negative looks down onto the ring. */
  tilt: number;
  /** Degrees. Dutch-angle roll. */
  roll: number;
  /** px. Counter-translate applied on top of the ring's rotateX(tilt) —
   *  without it, the far side of the ring visibly drifts vertically as
   *  tilt flattens toward 0 (rotateX pivots around the ring's own
   *  center, so a tilted ring's "far" edge sits off-center until this
   *  cancels it out). Computed from the far point specifically, since
   *  that's the part of the ring most visibly affected by the camera
   *  being above and outside it at low expansion. */
  anchorY: number;
}

const AT_REST = { radius: 460, tilt: -22, roll: -20, perspective: 1000, scale: 0.52 };
const AT_FULL = { radius: 1800, tilt: 0, roll: 0, perspective: 450, scale: 2.3 };

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Plain linear interpolation for radius/tilt/roll/perspective — the
 * "strong ease" the spec calls for is applied once, to the `expansion`
 * motion value's own time curve (see HeroScene's animate() call), not
 * duplicated here. Scale is the one exception: it eases in with
 * expansion² specifically, which is what makes the cards stay small for
 * roughly the first half of the reveal and swell mostly in the second —
 * the detail that sells "the camera is dropping into the ring" rather
 * than just zooming evenly the whole way.
 */
export function sceneForExpansion(expansion: number): Camera {
  const t = expansion < 0 ? 0 : expansion > 1 ? 1 : expansion;

  const radius = lerp(AT_REST.radius, AT_FULL.radius, t);
  const tilt = lerp(AT_REST.tilt, AT_FULL.tilt, t);
  const roll = lerp(AT_REST.roll, AT_FULL.roll, t);
  const perspective = lerp(AT_REST.perspective, AT_FULL.perspective, t);
  const scale = lerp(AT_REST.scale, AT_FULL.scale, t * t);

  // CSS rotateX(t) moves a point at depth z to y' = -z * sin(t). The far
  // side (z = -radius) lands at radius * sin(t) — this is its negative, so
  // the back of the ring stays on one level path while tilt flattens.
  const tiltRad = (tilt * Math.PI) / 180;
  const anchorY = -radius * Math.sin(tiltRad);

  return { radius, tilt, roll, perspective, scale, anchorY };
}
