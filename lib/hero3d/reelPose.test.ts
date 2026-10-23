import { describe, expect, it } from 'vitest';
import { DEAL_CARD_SPAN, FRONT_ANGLE, easeOutCubic, normalizeAngle, reelPose, type ReelScene } from './reelPose';

const TWO_PI = Math.PI * 2;
const SLOT_COUNT = 16;

/** Slot k of 16, at rest. */
function slotAngle(k: number): number {
  return (k * TWO_PI) / SLOT_COUNT;
}

/** Same "distance from front, walking one direction" measure reelPose
 *  uses internally — recomputed here so tests can predict its exact
 *  numbers rather than just re-deriving the implementation. */
function around(angle: number): number {
  return normalizeAngle(angle - FRONT_ANGLE);
}

const SCENE_COMPACT: ReelScene = { radius: 460, perspective: 1000, scale: 0.52 };
const SCENE_EXPANDED: ReelScene = { radius: 1800, perspective: 450, scale: 2.3 };

describe('normalizeAngle', () => {
  it('leaves an in-range angle untouched', () => {
    expect(normalizeAngle(1.2)).toBeCloseTo(1.2);
    expect(normalizeAngle(0)).toBeCloseTo(0);
  });

  it('wraps a negative angle into [0, 2*PI)', () => {
    expect(normalizeAngle(-0.5)).toBeCloseTo(TWO_PI - 0.5);
    expect(normalizeAngle(-TWO_PI)).toBeCloseTo(0);
  });

  it('wraps an angle past 2*PI back into range', () => {
    expect(normalizeAngle(TWO_PI + 0.3)).toBeCloseTo(0.3);
    expect(normalizeAngle(TWO_PI)).toBeCloseTo(0);
  });
});

describe('easeOutCubic', () => {
  it('maps the endpoints to themselves', () => {
    expect(easeOutCubic(0)).toBeCloseTo(0);
    expect(easeOutCubic(1)).toBeCloseTo(1);
  });

  it('clamps outside [0, 1]', () => {
    expect(easeOutCubic(-5)).toBe(0);
    expect(easeOutCubic(5)).toBe(1);
  });

  it('front-loads the motion (ease-out: faster start, slower finish)', () => {
    expect(easeOutCubic(0.25)).toBeGreaterThan(0.25);
    expect(easeOutCubic(0.75)).toBeGreaterThan(0.75);
  });

  it('is monotonically non-decreasing', () => {
    let prev = -Infinity;
    for (let t = 0; t <= 1; t += 0.05) {
      const value = easeOutCubic(t);
      expect(value).toBeGreaterThanOrEqual(prev);
      prev = value;
    }
  });
});

describe('reelPose: pure geometry once fully dealt (formation = 1)', () => {
  it.each([
    ['far center', 0],
    ['quarter turn', Math.PI / 2],
    ['nearest camera', Math.PI],
    ['three-quarter turn', (3 * Math.PI) / 2],
  ])('matches x = -sin(a)*r, z = -cos(a)*r for %s (yaw may be a coterminal angle)', (_label, angle) => {
    const pose = reelPose(angle, 1, SCENE_EXPANDED);
    // x/z are invariant under a full-turn offset, so these check the
    // real geometry regardless of which coterminal value `placed` lands
    // on (see the next test for that).
    expect(pose.x).toBeCloseTo(-Math.sin(angle) * SCENE_EXPANDED.radius, 4);
    expect(pose.z).toBeCloseTo(-Math.cos(angle) * SCENE_EXPANDED.radius, 4);
    expect(pose.appear).toBeCloseTo(1, 5);
  });

  it('yaw always lands on the angle itself, up to a whole turn', () => {
    for (const k of [0, 3, 7, 11, 15]) {
      const angle = slotAngle(k);
      const pose = reelPose(angle, 1, SCENE_EXPANDED);
      const diff = normalizeAngle(pose.yaw - angle);
      expect(Math.min(diff, TWO_PI - diff)).toBeCloseTo(0, 4);
    }
  });

  it('passes the scene scale straight through', () => {
    expect(reelPose(0, 1, SCENE_COMPACT).scale).toBe(SCENE_COMPACT.scale);
    expect(reelPose(1, 1, SCENE_EXPANDED).scale).toBe(SCENE_EXPANDED.scale);
  });

  it('never moves a card off the horizontal ring plane', () => {
    for (const k of [0, 3, 7, 11, 15]) {
      expect(reelPose(slotAngle(k), 1, SCENE_EXPANDED).y).toBe(0);
    }
  });

  it('every one of the 16 resting slots reaches appear = 1 by formation = 1', () => {
    for (let k = 0; k < SLOT_COUNT; k++) {
      expect(reelPose(slotAngle(k), 1, SCENE_EXPANDED).appear).toBeCloseTo(1, 5);
    }
  });

  it('drops the stack-flatten radius offset entirely once fully dealt', () => {
    // With dealt = 1 the (1 - dealt) term zeroes out regardless of order,
    // so every card should sit at exactly scene.radius, not pulled in.
    for (const k of [1, 6, 13]) {
      const angle = slotAngle(k);
      const pose = reelPose(angle, 1, SCENE_EXPANDED);
      const impliedRadius = Math.hypot(pose.x, pose.z);
      expect(impliedRadius).toBeCloseTo(SCENE_EXPANDED.radius, 3);
    }
  });
});

describe('reelPose: the deal (formation animates 0 to 1)', () => {
  it('at formation = 0, every card is invisible and stacked at the front angle', () => {
    for (const k of [0, 1, 8, 15]) {
      const pose = reelPose(slotAngle(k), 0, SCENE_COMPACT);
      expect(pose.appear).toBeCloseTo(0, 5);
      expect(pose.yaw).toBeCloseTo(FRONT_ANGLE, 5);
    }
  });

  it('sweeps every card the SAME direction from the front, not the short way each', () => {
    // A card just past the front in the swept direction (around small and
    // positive) should move forward from FRONT_ANGLE as it deals in, even
    // though the "short way" to its resting angle would be backward.
    const angle = FRONT_ANGLE + 0.05; // just past the front, in the swept direction
    const partial = reelPose(angle, 1, SCENE_COMPACT); // formation=1 only needed to confirm direction of travel via `around`
    expect(around(angle)).toBeLessThan(0.1); // confirms this card is early in the deal order
    // Sample it mid-swing explicitly:
    const orderFraction = around(angle) / TWO_PI;
    const cardStart = orderFraction * (1 - DEAL_CARD_SPAN);
    const midFormation = cardStart + DEAL_CARD_SPAN / 2;
    const mid = reelPose(angle, midFormation, SCENE_COMPACT);
    // Travelling the swept (positive) direction from FRONT_ANGLE, yaw
    // should be >= FRONT_ANGLE mid-swing, never dip below it.
    expect(mid.yaw).toBeGreaterThanOrEqual(FRONT_ANGLE - 1e-9);
    expect(partial.appear).toBeCloseTo(1, 5);
  });

  it("orders the deal by each card's distance from the front (swept direction): earlier order reaches full appear sooner", () => {
    const earlier = FRONT_ANGLE + 0.3; // small `around` -> starts (and finishes) dealing first
    const later = FRONT_ANGLE + 3.0; // larger `around` -> starts later

    for (let formation = 0; formation <= 1; formation += 0.05) {
      const earlierAppear = reelPose(earlier, formation, SCENE_COMPACT).appear;
      const laterAppear = reelPose(later, formation, SCENE_COMPACT).appear;
      expect(earlierAppear).toBeGreaterThanOrEqual(laterAppear - 1e-9);
    }
  });

  it("each card's appear is monotonically non-decreasing as formation increases", () => {
    const angle = slotAngle(6);
    let prev = -Infinity;
    for (let formation = 0; formation <= 1; formation += 0.02) {
      const appear = reelPose(angle, formation, SCENE_COMPACT).appear;
      expect(appear).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = appear;
    }
  });

  it('appear reaches 1 well before the swing (yaw) finishes settling', () => {
    // APPEAR_SPEEDUP means a card is fully visible at linear progress
    // 1/2.5 = 0.4, while its position keeps easing in until progress 1.
    const angle = slotAngle(5);
    const orderFraction = around(angle) / TWO_PI;
    const cardStart = orderFraction * (1 - DEAL_CARD_SPAN);
    const appearDoneFormation = cardStart + DEAL_CARD_SPAN * 0.4;
    const pose = reelPose(angle, appearDoneFormation, SCENE_COMPACT);
    expect(pose.appear).toBeCloseTo(1, 2);
    // Position is only at the very start of its ease-out here (progress
    // just reached 0.4, well short of 1), so yaw should still be
    // noticeably short of its final resting value, not already there.
    const finalPose = reelPose(angle, 1, SCENE_COMPACT);
    expect(Math.abs(pose.yaw - finalPose.yaw)).toBeGreaterThan(0.2);
  });

  it('is a pure function: same inputs always produce the same outputs', () => {
    const a = reelPose(1.234, 0.42, SCENE_COMPACT);
    const b = reelPose(1.234, 0.42, SCENE_COMPACT);
    expect(a).toEqual(b);
  });

  it('clamps formation outside [0, 1] rather than extrapolating unboundedly', () => {
    const angle = slotAngle(0);
    expect(reelPose(angle, -1, SCENE_COMPACT).appear).toBeCloseTo(0, 5);
    expect(reelPose(angle, 2, SCENE_COMPACT).appear).toBeCloseTo(1, 5);
  });

  it('pulls the radius in slightly for a not-yet-dealt card, proportional to its order', () => {
    // A late-order card (large `around`) at formation = 0 should sit
    // strictly closer in than scene.radius — the "reads as one stack"
    // flatten — while the very first card in the order (around ~ 0)
    // should barely be pulled in at all.
    const lateAngle = FRONT_ANGLE + Math.PI * 1.5; // large `around`
    const earlyAngle = FRONT_ANGLE + 0.01; // tiny `around`

    const latePose = reelPose(lateAngle, 0, SCENE_COMPACT);
    const earlyPose = reelPose(earlyAngle, 0, SCENE_COMPACT);

    const lateRadius = Math.hypot(latePose.x, latePose.z);
    const earlyRadius = Math.hypot(earlyPose.x, earlyPose.z);

    expect(lateRadius).toBeLessThan(SCENE_COMPACT.radius);
    expect(earlyRadius).toBeCloseTo(SCENE_COMPACT.radius, 1);
    expect(lateRadius).toBeLessThan(earlyRadius);
  });
});

describe('reelPose: behindCamera', () => {
  it('flags a card once its depth reaches the perspective distance', () => {
    const scene: ReelScene = { radius: 1800, perspective: 450, scale: 2.3 };
    expect(reelPose(Math.PI, 1, scene).behindCamera).toBe(true);
  });

  it('does not flag a card comfortably in front of the perspective plane', () => {
    const scene: ReelScene = { radius: 1800, perspective: 450, scale: 2.3 };
    expect(reelPose(0, 1, scene).behindCamera).toBe(false);
  });

  it('is false just under the boundary, true right at it', () => {
    const perspective = 500;
    const scene: ReelScene = { radius: perspective, perspective, scale: 1 };
    expect(reelPose(Math.PI, 1, scene).behindCamera).toBe(true);
    expect(reelPose(Math.PI, 1, { ...scene, radius: perspective - 1 }).behindCamera).toBe(false);
  });

  it('never triggers for a radius/perspective pair where the ring never reaches the eye point', () => {
    const scene: ReelScene = { radius: 100, perspective: 1000, scale: 0.5 };
    for (let k = 0; k < SLOT_COUNT; k++) {
      expect(reelPose(slotAngle(k), 1, scene).behindCamera).toBe(false);
    }
  });
});
