import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { connection } from 'next/server';
import {
  Hanken_Grotesk,
  Bricolage_Grotesque,
  JetBrains_Mono,
  Newsreader,
  Schibsted_Grotesk,
  Noto_Sans_Devanagari,
  Noto_Sans_Tamil,
  Noto_Sans_Telugu,
  Noto_Sans_Bengali,
  Noto_Sans_Gujarati,
  Noto_Sans_Malayalam,
  Noto_Sans_Gurmukhi,
  Noto_Sans_Kannada,
  Noto_Sans_Arabic,
  Inter,
} from 'next/font/google';
import { AppToaster } from '@/components/shared/AppToaster';
import { THEME_BOOT } from '@/lib/themeBoot';
import './globals.css';
import '../styles/panel.css';

const body = Hanken_Grotesk({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-body-loaded', display: 'swap' });
const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display-loaded', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-mono-loaded', display: 'swap' });

/** Home page only. The portals read Bricolage and Hanken Grotesk through
 *  --font-display/--font-body; these two are their own variables so they
 *  never leak into them. Newsreader carries the headlines (its opsz axis
 *  keeps it crisp at display sizes), Schibsted Grotesk everything else. */
const landingDisplay = Newsreader({
  subsets: ['latin'],
  axes: ['opsz'],
  variable: '--font-landing-display-loaded',
  display: 'swap',
  // next/font ships no fallback metrics for Newsreader and errors on every
  // build trying to find them; the Georgia fallback is close enough.
  adjustFontFallback: false,
});
const landingSans = Schibsted_Grotesk({
  subsets: ['latin'],
  variable: '--font-landing-sans-loaded',
  display: 'swap',
});

/**
 * Hanken Grotesk carries none of the Indic scripts or Arabic, so every
 * language label in the application form would otherwise fall back to a
 * system font and look inconsistent. These subsets back --font-indic.
 */
const devanagari = Noto_Sans_Devanagari({ subsets: ['devanagari'], variable: '--font-devanagari', display: 'swap' });
const tamil = Noto_Sans_Tamil({ subsets: ['tamil'], variable: '--font-tamil', display: 'swap' });
const telugu = Noto_Sans_Telugu({ subsets: ['telugu'], variable: '--font-telugu', display: 'swap' });
const bengali = Noto_Sans_Bengali({ subsets: ['bengali'], variable: '--font-bengali', display: 'swap' });
const gujarati = Noto_Sans_Gujarati({ subsets: ['gujarati'], variable: '--font-gujarati', display: 'swap' });
const malayalam = Noto_Sans_Malayalam({ subsets: ['malayalam'], variable: '--font-malayalam', display: 'swap' });
const gurmukhi = Noto_Sans_Gurmukhi({ subsets: ['gurmukhi'], variable: '--font-gurmukhi', display: 'swap' });
const kannada = Noto_Sans_Kannada({ subsets: ['kannada'], variable: '--font-kannada', display: 'swap' });
const arabic = Noto_Sans_Arabic({ subsets: ['arabic'], variable: '--font-arabic', display: 'swap' });

/** The three panels use Inter, kept as one token (--font in styles/tokens.css). */
const inter = Inter({ subsets: ['latin'], variable: '--font-inter-loaded', display: 'swap' });

const fontVariables = [
  inter, body, display, mono, landingDisplay, landingSans,
  devanagari, tamil, telugu, bengali, gujarati, malayalam, gurmukhi, kannada, arabic,
].map((f) => f.variable).join(' ');

export const metadata: Metadata = {
  title: 'blackcoffee network',
  description: 'A managed network of UGC creators, run by Blackcoffee Media.',
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#0b0908',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Every page renders per request: the Content-Security-Policy's script
  // nonce is new on each response (lib/csp.ts), and a page built ahead of
  // time would carry none, so its scripts would be blocked.
  await connection();
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        {/* Sets the panel theme before first paint so there is no flash. The landing pages ignore it. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body>
        {children}
        <AppToaster />
      </body>
    </html>
  );
}
