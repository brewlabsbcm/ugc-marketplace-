'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutGroup } from 'motion/react';
import SmoothScroll, { scrollPageTo } from '@/components/motion/SmoothScroll';
import LandingHeader from './LandingHeader';
import LandingHero from './LandingHero';
import LandingBrands from './LandingBrands';
import LandingServices from './LandingServices';
import LandingProcess from './LandingProcess';
import LandingCreators from './LandingCreators';
import LandingContact from './LandingContact';
import LandingFAQ from './LandingFAQ';
import LandingReelWall from './LandingReelWall';
import LandingNeverAgain from './LandingNeverAgain';
import LandingFooter from './LandingFooter';
import LandingRoot from './LandingRoot';
import type { Reel } from './hero3d/reels';
import { BRAND_SECTIONS, LandingViewProvider, viewHref, type LandingView } from './landingView';

/** Glides to a section, clearing the fixed header the way its
 *  scroll-margin-top asks; null is the top of the page. */
function scrollToSection(id: string | null) {
  if (id === null) return scrollPageTo(0);
  const el = document.getElementById(id);
  if (!el) return;
  const margin = Number.parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  scrollPageTo(el.getBoundingClientRect().top + window.scrollY - margin);
}

/**
 * The blackcoffee network landing page. The loader and the hero are one 3D
 * scene (LandingHero → hero3d/HeroScene). Two signals come out of it:
 * `loaderCleared` (the brand word flies into the header's wordmark, which
 * is what the LayoutGroup is for) and `chromeReady` (header and headline
 * start while the ring is still settling).
 *
 * Below the hero the page is one of two views, picked by the header's
 * Creator / Brand tabs (landingView.tsx). The hero stays mounted across a
 * switch, so the 3D scene never restarts; only its heading changes.
 *
 * LandingRoot carries the theme: tokens, data-theme and the switch.
 */
export default function HomePage({ reels }: { reels: Reel[] }) {
  const [loaderCleared, setLoaderCleared] = useState(false);
  const [chromeReady, setChromeReady] = useState(false);

  const [view, setView] = useState<LandingView>('creator');
  /** Where to scroll once the next view has rendered: a section id, or
   *  null for the top. Undefined when nothing is waiting. */
  const pendingScroll = useRef<string | null | undefined>(undefined);

  const onLoaderCleared = useCallback(() => setLoaderCleared(true), []);
  const onChromeReady = useCallback(() => setChromeReady(true), []);

  // Arrival: ?view=brand, or a hash for a brand section, opens the Brand
  // view. Read after mount so the server render (always Creator) hydrates
  // cleanly; the loader covers the swap.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    const brand = new URLSearchParams(window.location.search).get('view') === 'brand' || BRAND_SECTIONS.includes(hash);
    if (brand) setView('brand');
  }, []);

  // The section in the arrival hash did not exist when the browser looked
  // for it, and the loader holds the page still anyway: go there once the
  // loader has cleared.
  useEffect(() => {
    if (!loaderCleared) return;
    const hash = window.location.hash.slice(1);
    if (hash) scrollToSection(hash);
  }, [loaderCleared]);

  const show = useCallback(
    (next: LandingView, anchor?: string) => {
      window.history.replaceState(null, '', viewHref(next));
      if (next === view) {
        scrollToSection(anchor ?? null);
        return;
      }
      pendingScroll.current = anchor ?? null;
      setView(next);
    },
    [view]
  );

  // A new view has rendered. A tab switch starts it at the top straight
  // away, like opening a page; a jump to a section glides there.
  useEffect(() => {
    const target = pendingScroll.current;
    if (target === undefined) return;
    pendingScroll.current = undefined;
    if (target === null) scrollPageTo(0, true);
    else scrollToSection(target);
  }, [view]);

  return (
    <LayoutGroup>
      <LandingViewProvider value={{ view, show }}>
        <LandingRoot>
          <SmoothScroll />

          <LandingHeader loaderCleared={loaderCleared} chromeReady={chromeReady} />
          <main>
            <LandingHero
              view={view}
              reels={reels}
              chromeReady={chromeReady}
              onLoaderCleared={onLoaderCleared}
              onChromeReady={onChromeReady}
            />
            {view === 'brand' ? (
              <>
                <LandingNeverAgain key="brand" view="brand" />
                <LandingBrands />
                <LandingServices />
                <LandingProcess />
                <LandingContact />
              </>
            ) : (
              <>
                <LandingNeverAgain key="creator" view="creator" />
                <LandingBrands />
                <LandingCreators reel={reels[1] ?? reels[0] ?? null} />
                <LandingReelWall reels={reels} />
                <LandingFAQ />
              </>
            )}
          </main>
          <LandingFooter />
        </LandingRoot>
      </LandingViewProvider>
    </LayoutGroup>
  );
}
