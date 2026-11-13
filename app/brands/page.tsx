import type { Metadata, Viewport } from 'next';
import HomePage from '@/components/home/HomePage';
import { loadReels } from '@/components/home/hero3d/loadReels';

/** The landing page's Brands view at its own address. Same page as `/`
 *  (components/home/HomePage.tsx), opened on Brands; the header's tabs
 *  switch between the two without reloading the hero. */
export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'For brands | blackcoffee network',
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
  return <HomePage reels={loadReels()} initialView="brand" />;
}
