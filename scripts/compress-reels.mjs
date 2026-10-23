#!/usr/bin/env node
// Turns raw phone videos into what the landing page serves.
//
// Put originals in media-source/reels/ (any of .mp4 .mov .m4v .webm .mkv,
// any size, 4K and HDR included), then run:
//
//   npm run reels
//
// For every source it writes five files into public/media/reels/:
//
//   <name>.webm           720x1280, VP9 + Opus. The player, with sound.
//   <name>.mp4            Same in H.264 + AAC, for browsers without VP9.
//   <name>-preview.webm   432x768, 24fps, first 6 seconds, silent. The ring cards.
//   <name>-preview.mp4    Same in H.264.
//   <name>.webp           Poster frame.
//
// Every output is 9:16. A source in any other shape is centred over a
// blurred, darkened copy of itself rather than cropped. HDR (HLG or PQ)
// footage is tone-mapped to SDR so it doesn't play back washed out.
// Sources whose outputs already exist and are newer are skipped; pass
// --force to rebuild everything.
//
// Needs ffmpeg on PATH, or its location in FFMPEG_PATH.
// Windows: `winget install Gyan.FFmpeg`. macOS: `brew install ffmpeg`.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SOURCE_DIR = path.join('media-source', 'reels');
const OUT_DIR = path.join('public', 'media', 'reels');
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const SOURCE = /\.(mp4|mov|m4v|webm|mkv)$/i;
const PREVIEW_SECONDS = 6;
const POSTER_AT_SECONDS = 0.4;
const force = process.argv.includes('--force');

function slugify(file) {
  return path
    .basename(file, path.extname(file))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isHdr(source) {
  // ffmpeg prints the stream's colour description on stderr, e.g.
  // "yuv420p10le(tv, bt2020nc/bt2020/arib-std-b67)".
  const probe = spawnSync(FFMPEG, ['-hide_banner', '-i', source], { encoding: 'utf8' });
  return /arib-std-b67|smpte2084/.test(probe.stderr ?? '');
}

function outputsFor(slug) {
  return ['.webm', '.mp4', '-preview.webm', '-preview.mp4', '.webp'].map((suffix) => path.join(OUT_DIR, slug + suffix));
}

function upToDate(source, outputs) {
  const sourceTime = fs.statSync(source).mtimeMs;
  return outputs.every((out) => fs.existsSync(out) && fs.statSync(out).mtimeMs >= sourceTime);
}

function compress(source, slug) {
  const [fullWebm, fullMp4, previewWebm, previewMp4, poster] = outputsFor(slug);

  // Tone-map HDR to SDR first; everything after works in 8-bit BT.709.
  const toSdr = isHdr(source)
    ? 'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,'
    : '';

  const graph = [
    `[0:v]${toSdr}fps=30,format=yuv420p,split=2[a][b]`,
    // Background: the frame itself, cover-scaled, blurred and dimmed.
    '[a]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,gblur=sigma=28,eq=brightness=-0.08[bg]',
    // Foreground: the whole frame, contained. Covers the background
    // exactly when the source is already 9:16.
    '[b]scale=720:1280:force_original_aspect_ratio=decrease[fg]',
    '[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1,format=yuv420p,split=4[fw][fm][p][ps]',
    `[p]trim=0:${PREVIEW_SECONDS},setpts=PTS-STARTPTS,fps=24,scale=432:768,split=2[pw][pm]`,
    `[ps]trim=start=${POSTER_AT_SECONDS},setpts=PTS-STARTPTS,scale=432:768[poster]`,
  ].join(';');

  const args = [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', source,
    '-filter_complex', graph,

    // Quality-targeted, with a bitrate ceiling: handheld phone footage is
    // noisy, and without a cap a shaky clip can cost several times what a
    // steady one does. About 1 Mbps for the player, 300 kbps for previews.
    '-map', '[fw]', '-map', '0:a?',
    '-c:v', 'libvpx-vp9', '-crf', '38', '-b:v', '1000k', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4',
    '-c:a', 'libopus', '-b:a', '64k', '-ac', '2',
    fullWebm,

    '-map', '[fm]', '-map', '0:a?',
    '-c:v', 'libx264', '-crf', '28', '-maxrate', '1300k', '-bufsize', '2600k', '-preset', 'slow', '-profile:v', 'high',
    '-movflags', '+faststart',
    '-c:a', 'aac', '-b:a', '96k', '-ac', '2',
    fullMp4,

    '-map', '[pw]', '-an',
    '-c:v', 'libvpx-vp9', '-crf', '44', '-b:v', '300k', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4',
    previewWebm,

    '-map', '[pm]', '-an',
    '-c:v', 'libx264', '-crf', '31', '-maxrate', '400k', '-bufsize', '800k', '-preset', 'slow', '-profile:v', 'high',
    '-movflags', '+faststart',
    previewMp4,

    '-map', '[poster]', '-frames:v', '1', '-c:v', 'libwebp', '-quality', '72',
    poster,
  ];

  const result = spawnSync(FFMPEG, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`ffmpeg exited with ${result.status} for ${source}`);
}

if (!fs.existsSync(SOURCE_DIR)) {
  console.error(`No ${SOURCE_DIR}/ folder. Put the original videos there and run this again.`);
  process.exit(1);
}
fs.mkdirSync(OUT_DIR, { recursive: true });

const sources = fs.readdirSync(SOURCE_DIR).filter((f) => SOURCE.test(f));
const seen = new Map();
for (const file of sources) {
  let slug = slugify(file);
  // "clip.mov" and "clip.mp4" are different videos: keep both.
  if (seen.has(slug)) slug = `${slug}-${path.extname(file).slice(1).toLowerCase()}`;
  seen.set(slug, file);

  const source = path.join(SOURCE_DIR, file);
  if (!force && upToDate(source, outputsFor(slug))) {
    console.log(`skip     ${file}`);
    continue;
  }
  const started = Date.now();
  process.stdout.write(`compress ${file} -> ${slug} ... `);
  compress(source, slug);
  const kb = outputsFor(slug).map((f) => Math.round(fs.statSync(f).size / 1024));
  console.log(`done in ${Math.round((Date.now() - started) / 1000)}s (webm ${kb[0]}KB, mp4 ${kb[1]}KB, preview ${kb[2]}KB, poster ${kb[4]}KB)`);
}
