import { describe, expect, it } from 'vitest';
import { firstSeenReels, initialAssignment, pickReel } from './assignReels';
import { SLOT_COUNT } from './reels';

function ringDistance(a: number, b: number): number {
  const d = Math.abs(a - b);
  return Math.min(d, SLOT_COUNT - d);
}

/** Closest two slots showing the same clip, round the ring. */
function closestRepeat(assigned: number[]): number {
  let closest = Infinity;
  assigned.forEach((reel, i) =>
    assigned.forEach((other, j) => {
      if (i < j && reel === other) closest = Math.min(closest, ringDistance(i, j));
    })
  );
  return closest;
}

describe('initialAssignment', () => {
  it('never repeats a clip when there are enough to go round', () => {
    expect(new Set(initialAssignment(16)).size).toBe(16);
    expect(new Set(initialAssignment(40)).size).toBe(16);
  });

  it('puts the one unavoidable repeat half a turn away', () => {
    // Slots 0 and 15 are neighbours on the ring; wrapping round with
    // i % count used to put the same clip side by side there.
    expect(closestRepeat(initialAssignment(15))).toBe(8);
  });

  it('never puts the same clip in neighbouring slots, even with few clips', () => {
    for (let count = 3; count < SLOT_COUNT; count++) {
      expect(closestRepeat(initialAssignment(count))).toBeGreaterThan(1);
    }
  });

  it('is the same every time, so server and browser render alike', () => {
    expect(initialAssignment(9)).toEqual(initialAssignment(9));
  });
});

describe('pickReel', () => {
  it('prefers a clip that is not on the ring at all', () => {
    const assigned = initialAssignment(20);
    for (let run = 0; run < 50; run++) {
      const pick = pickReel(3, assigned, 20, true);
      const elsewhere = assigned.filter((_, i) => i !== 3);
      expect(elsewhere).not.toContain(pick);
      expect(pick).not.toBe(assigned[3]);
    }
  });

  it('changes the clip when it recycles a slot', () => {
    const assigned = initialAssignment(15);
    for (let slot = 0; slot < SLOT_COUNT; slot++) {
      expect(pickReel(slot, assigned, 15, true)).not.toBe(assigned[slot]);
    }
  });
});

describe('firstSeenReels', () => {
  it('starts from the centre slot and lists each clip once', () => {
    const seen = firstSeenReels(15, 7);
    expect(seen[0]).toBe(initialAssignment(15)[0]);
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.length).toBe(7);
  });
});
