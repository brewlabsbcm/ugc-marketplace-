import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import type { Reel, ReelSource } from './reels';

const REELS_DIR = path.join(process.cwd(), 'public', 'media', 'reels');
const PUBLIC_PATH = '/media/reels';
const PREVIEW_SUFFIX = '-preview';
const POSTER_EXTENSIONS = ['.webp', '.jpg', '.jpeg', '.png'];
/** Preference order: VP9 WebM is roughly half the size of H.264 MP4 at the
 *  same quality; MP4 is there for browsers that can't play it. */
const FORMATS: { ext: string; type: string; audioType: string }[] = [
  { ext: '.webm', type: 'video/webm; codecs="vp9"', audioType: 'video/webm; codecs="vp9, opus"' },
  { ext: '.mp4', type: 'video/mp4; codecs="avc1.640028"', audioType: 'video/mp4; codecs="avc1.640028, mp4a.40.2"' },
];

/**
 * Every reel in public/media/reels/, in file-name order. A reel is a base
 * name with at least one full video (`name.webm` or `name.mp4`); its
 * `name-preview.*` files and `name.webp` poster are picked up when present
 * (scripts/compress-reels.mjs writes all of them). Without a preview the
 * ring plays the full file instead.
 *
 * Runs on the server only: at build time for the deployed page, on every
 * request under `next dev`.
 */
export function loadReels(): Reel[] {
  let files: string[];
  try {
    files = fs.readdirSync(REELS_DIR);
  } catch {
    return [];
  }
  const present = new Set(files.map((f) => f.toLowerCase()));
  const url = (file: string) => `${PUBLIC_PATH}/${encodeURIComponent(file)}`;

  const sourcesFor = (base: string, withAudio: boolean): ReelSource[] =>
    FORMATS.filter((f) => present.has(`${base}${f.ext}`.toLowerCase())).map((f) => ({
      src: url(`${base}${f.ext}`),
      type: withAudio ? f.audioType : f.type,
    }));

  const bases = new Set(
    files
      .filter((file) => FORMATS.some((f) => file.toLowerCase().endsWith(f.ext)))
      .map((file) => path.basename(file, path.extname(file)))
      .filter((base) => !base.endsWith(PREVIEW_SUFFIX))
  );

  return Array.from(bases)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
    .map((base, i) => {
      const full = sourcesFor(base, true);
      const preview = sourcesFor(`${base}${PREVIEW_SUFFIX}`, false);
      const poster = POSTER_EXTENSIONS.map((ext) => `${base}${ext}`).find((f) => present.has(f.toLowerCase()));
      return {
        slug: base,
        label: `Creator reel ${i + 1}`,
        poster: poster ? url(poster) : null,
        preview: preview.length ? preview : full,
        full,
      };
    });
}
