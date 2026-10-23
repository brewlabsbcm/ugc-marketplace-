import { SLOT_COUNT } from './reels';

/**
 * Which clip a slot should show, given what every other slot shows.
 * A clip that isn't on the ring at all comes first, so nothing repeats
 * while anything is unused. When every clip is already out (fewer clips
 * than slots), the pick is the clip whose nearest copy is furthest round
 * the ring: about half a turn away, which is never on screen at the same
 * time as this slot. `random` is off for the first render, which has to
 * match between server and browser.
 */
export function pickReel(slot: number, assigned: number[], count: number, random: boolean): number {
  const others = assigned.filter((_, i) => i !== slot);
  const unused = Array.from({ length: count }, (_, r) => r).filter((r) => !others.includes(r) && r !== assigned[slot]);
  if (unused.length) return random ? unused[Math.floor(Math.random() * unused.length)] : unused[0];

  let best = 0;
  let bestGap = -1;
  for (let r = 0; r < count; r++) {
    if (r === assigned[slot] && count > 1) continue;
    let gap = SLOT_COUNT;
    assigned.forEach((reel, i) => {
      if (reel !== r || i === slot) return;
      const d = Math.abs(i - slot);
      gap = Math.min(gap, d, SLOT_COUNT - d);
    });
    if (gap > bestGap) {
      bestGap = gap;
      best = r;
    }
  }
  return best;
}

/** The ring's starting clips, slot by slot. Deterministic. */
export function initialAssignment(count: number): number[] {
  const assigned: number[] = Array(SLOT_COUNT).fill(-1);
  if (!count) return assigned.map(() => 0);
  for (let slot = 0; slot < SLOT_COUNT; slot++) assigned[slot] = pickReel(slot, assigned, count, false);
  return assigned;
}

/** The clips facing the camera when the ring first settles, nearest the
 *  centre first: slot 0 is dead centre, its neighbours either side next.
 *  The loader preloads these and nothing else. */
export function firstSeenReels(count: number, limit: number): number[] {
  const assigned = initialAssignment(count);
  const bySlotDistance = Array.from({ length: SLOT_COUNT }, (_, slot) => slot).sort(
    (a, b) => Math.min(a, SLOT_COUNT - a) - Math.min(b, SLOT_COUNT - b)
  );
  const reels: number[] = [];
  for (const slot of bySlotDistance) {
    const reel = assigned[slot];
    if (count && !reels.includes(reel)) reels.push(reel);
    if (reels.length === limit) break;
  }
  return reels;
}
