/**
 * A brief's slots: one per creator it asks for. An agreed creator, an open
 * offer or a profile with the brand holds one; the rest are free. Any number
 * can apply. The database holds the same rule (migration 0063).
 */
export interface Slots {
  /** Null on older briefs that never said how many: no limit. */
  needed: number | null;
  agreed: number;
  offered: number;
  withBrand: number;
  /** Null when there is no limit. */
  free: number | null;
}

export function countSlots(needed: number | null, held: { agreed: number; offered: number; withBrand: number }): Slots {
  const taken = held.agreed + held.offered + held.withBrand;
  return { needed, ...held, free: needed === null ? null : Math.max(0, needed - taken) };
}

/** "2 agreed, 1 offered, 2 open" for a row. */
export function slotsText(s: Slots): string {
  const parts = [s.agreed && `${s.agreed} agreed`, s.offered && `${s.offered} offered`, s.withBrand && `${s.withBrand} with the brand`, s.free && `${s.free} open`].filter(Boolean);
  return parts.join(', ') || (s.needed && s.free === 0 ? 'Full' : 'None yet');
}
