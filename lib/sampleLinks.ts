import type { SocialPlatform } from '@/lib/types';

/** How a creator's sample link can be previewed inside the admin, without
 *  leaving the page: a video file plays in a <video>, the big hosts load
 *  their own embeddable player, anything else is a plain link. Pure, so
 *  it's unit tested (sampleLinks.test.ts). */
export type SamplePreview =
  | { kind: 'video'; src: string }
  | { kind: 'embed'; src: string; host: string; shape: 'portrait' | 'landscape' }
  | { kind: 'link'; host: string };

export function samplePreview(raw: string): SamplePreview {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { kind: 'link', host: raw };
  }
  const host = url.hostname.replace(/^www\./, '');
  const path = url.pathname;

  if (/\.(mp4|webm|mov|m4v)$/i.test(path)) return { kind: 'video', src: raw };

  if (host === 'youtu.be' || host.endsWith('youtube.com')) {
    const short = path.match(/^\/shorts\/([\w-]{6,})/);
    const id = host === 'youtu.be' ? path.slice(1).split('/')[0] : short?.[1] ?? url.searchParams.get('v');
    if (id) {
      return {
        kind: 'embed',
        src: `https://www.youtube-nocookie.com/embed/${id}`,
        host: 'YouTube',
        shape: short ? 'portrait' : 'landscape',
      };
    }
  }

  if (host.endsWith('instagram.com')) {
    const post = path.match(/^\/(p|reel|reels|tv)\/([\w-]+)/);
    if (post) {
      const type = post[1] === 'reels' ? 'reel' : post[1];
      return { kind: 'embed', src: `https://www.instagram.com/${type}/${post[2]}/embed`, host: 'Instagram', shape: 'portrait' };
    }
  }

  if (host === 'drive.google.com') {
    const file = path.match(/\/file\/d\/([\w-]+)/)?.[1] ?? url.searchParams.get('id');
    if (file) {
      return { kind: 'embed', src: `https://drive.google.com/file/d/${file}/preview`, host: 'Google Drive', shape: 'landscape' };
    }
  }

  if (host === 'vimeo.com') {
    const id = path.match(/^\/(\d+)/)?.[1];
    if (id) return { kind: 'embed', src: `https://player.vimeo.com/video/${id}`, host: 'Vimeo', shape: 'landscape' };
  }

  return { kind: 'link', host };
}

const PROFILE_BASE: Partial<Record<SocialPlatform, string>> = {
  instagram: 'https://www.instagram.com/',
  youtube: 'https://www.youtube.com/@',
  tiktok: 'https://www.tiktok.com/@',
  x: 'https://x.com/',
  facebook: 'https://www.facebook.com/',
  snapchat: 'https://www.snapchat.com/add/',
  linkedin: 'https://www.linkedin.com/in/',
};

/** Where a creator's handle lives on its platform. Creators sometimes paste
 *  a full URL or a leading @ instead of a bare handle; both are handled. */
export function socialProfileUrl(platform: SocialPlatform, handle: string): string | null {
  const h = handle.trim();
  if (/^https?:\/\//i.test(h)) return h;
  const base = PROFILE_BASE[platform];
  if (!base) return null;
  return base + h.replace(/^@/, '');
}

/** "48.2K", "1.2M": how follower counts are usually read. */
export function formatFollowers(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  return String(n);
}
