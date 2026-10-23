/**
 * The real assets the ring shows. Only 6 unique clips exist today
 * (public/media/creators/*) — the 16 DOM card slots recycle through them
 * (see HeroRing's recycling), so the wall can show more variety than that
 * without needing more real footage.
 */
export interface Reel {
  slug: string;
  poster: string;
  video: string;
  /** Real text label for the card's link — screen readers never see "ugc3". */
  label: string;
}

export const REELS: Reel[] = [1, 2, 3, 4, 5, 6].map((n) => ({
  slug: `ugc${n}`,
  poster: `/media/creators/ugc${n}.jpg`,
  video: `/media/creators/ugc${n}.mp4`,
  label: `Creator reel ${n}`,
}));

export const SLOT_COUNT = 16;
