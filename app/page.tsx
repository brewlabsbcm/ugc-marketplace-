import type { Metadata, Viewport } from 'next';
import HomePage from '@/components/home/HomePage';
import { loadReels } from '@/components/home/hero3d/loadReels';

/** Static: the reel list is read from public/media/reels/ when the site is
 *  built (and on every request under `next dev`), so a deployed page never
 *  touches the file system at runtime. */
export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'blackcoffee network, creator-made UGC for brands',
  description:
    'blackcoffee network casts vetted creators for your brand, runs every shoot end to end, and delivers UGC that is ready to post or run as ads.',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

export default function Page() {
  return <HomePage reels={loadReels()} />;
}
