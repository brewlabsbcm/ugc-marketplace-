/**
 * One clip on the hero ring. The list is read from disk by loadReels.ts
 * (public/media/reels/, written by `npm run reels`), so adding footage is a
 * file drop plus one command, not a code change. The 16 DOM card slots
 * recycle through however many clips exist (see HeroRing's recycling).
 */
export interface ReelSource {
  src: string;
  /** Full MIME type with codecs, as canPlayType wants it. */
  type: string;
}

export interface Reel {
  slug: string;
  /** Real text label for the card's button, so screen readers never hear
   *  a file name. */
  label: string;
  poster: string | null;
  /** Small, silent, a few seconds long: what the ring cards loop. */
  preview: ReelSource[];
  /** Full length with sound: what the player loads on demand. */
  full: ReelSource[];
}

export const SLOT_COUNT = 16;

/** The first source this browser can play (WebM is listed first, MP4 is
 *  the fallback for browsers without VP9). */
export function pickSource(video: HTMLVideoElement, sources: ReelSource[]): string | null {
  return (sources.find((source) => video.canPlayType(source.type) !== '') ?? sources[0])?.src ?? null;
}
