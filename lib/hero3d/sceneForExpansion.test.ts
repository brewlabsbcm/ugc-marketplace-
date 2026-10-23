import { describe, expect, it } from 'vitest';
import { sceneForExpansion } from './sceneForExpansion';

describe('sceneForExpansion', () => {
  it('matches the spec values exactly at the two ends', () => {
    const atRest = sceneForExpansion(0);
    expect(atRest.radius).toBeCloseTo(460);
    expect(atRest.tilt).toBeCloseTo(-22);
    expect(atRest.roll).toBeCloseTo(-20);
    expect(atRest.perspective).toBeCloseTo(1000);
    expect(atRest.scale).toBeCloseTo(0.52);

    const atFull = sceneForExpansion(1);
    expect(atFull.radius).toBeCloseTo(1800);
    expect(atFull.tilt).toBeCloseTo(0);
    expect(atFull.roll).toBeCloseTo(0);
    expect(atFull.perspective).toBeCloseTo(450);
    expect(atFull.scale).toBeCloseTo(2.3);
    // Tilt is 0 at full expansion, so there's nothing left to cancel.
    expect(atFull.anchorY).toBeCloseTo(0);
  });

  it('interpolates radius/tilt/roll/perspective linearly at the midpoint', () => {
    const mid = sceneForExpansion(0.5);
    expect(mid.radius).toBeCloseTo((460 + 1800) / 2);
    expect(mid.tilt).toBeCloseTo((-22 + 0) / 2);
    expect(mid.roll).toBeCloseTo((-20 + 0) / 2);
    expect(mid.perspective).toBeCloseTo((1000 + 450) / 2);
  });

  it('eases scale in with expansion squared, not linearly', () => {
    const mid = sceneForExpansion(0.5);
    const linearMid = 0.52 + (2.3 - 0.52) * 0.5;
    // expansion^2 at 0.5 is 0.25, well short of the linear midpoint —
    // cards should still read as noticeably smaller than a plain lerp
    // would have them at the halfway point of the reveal.
    expect(mid.scale).toBeLessThan(linearMid);
    expect(mid.scale).toBeCloseTo(0.52 + (2.3 - 0.52) * 0.25);
  });

  it('cancels the far side drift: anchorY + (far point y after rotateX) = 0', () => {
    for (const e of [0, 0.25, 0.5, 0.75]) {
      const s = sceneForExpansion(e);
      const t = (s.tilt * Math.PI) / 180;
      // CSS rotateX(t): y' = y*cos(t) - z*sin(t), far point is y=0, z=-radius.
      const farPointY = -(-s.radius) * Math.sin(t);
      expect(s.anchorY + farPointY).toBeCloseTo(0, 6);
    }
  });

  it('pushes the ring down while it is tilted from above (tilt < 0)', () => {
    const atRest = sceneForExpansion(0);
    expect(atRest.anchorY).toBeGreaterThan(0);

    const atFull = sceneForExpansion(1);
    expect(atFull.anchorY).toBeCloseTo(0);
  });

  it('clamps outside [0, 1]', () => {
    expect(sceneForExpansion(-1)).toEqual(sceneForExpansion(0));
    expect(sceneForExpansion(2)).toEqual(sceneForExpansion(1));
  });
});
