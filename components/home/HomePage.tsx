'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

/** Reels never picked for the side videos: the FixMyScore ads (ugc4 to
 *  ugc6). They still play in the hero and on the reel wall. */
const SIDE_REEL_EXCLUDED = new Set(['ugc4', 'ugc5', 'ugc6']);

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
export default function HomePage({ reels, initialView = 'creator' }: { reels: Reel[]; initialView?: LandingView }) {
  const [loaderCleared, setLoaderCleared] = useState(false);
  const [chromeReady, setChromeReady] = useState(false);

  const [view, setView] = useState<LandingView>(initialView);
  /** Where to scroll once the next view has rendered: a section id, or
   *  null for the top. Undefined when nothing is waiting. */
  const pendingScroll = useRef<string | null | undefined>(undefined);

  // The reels beside "Creators, get paid to shoot." and "What we make for
  // brands": two different clips, picked at random on every visit from
  // every reel except SIDE_REEL_EXCLUDED. Picked after mount, since the page
  // is static HTML and the server render must match; both sections sit far
  // below the hero and their videos load only once in view, so the swap is
  // never seen.
  const sidePool = useMemo(() => {
    const pool = reels.filter((reel) => !SIDE_REEL_EXCLUDED.has(reel.slug));
    return pool.length > 0 ? pool : reels;
  }, [reels]);
  const [sideReels, setSideReels] = useState<[Reel | null, Reel | null]>(() => [
    sidePool[0] ?? null,
    sidePool[1] ?? sidePool[0] ?? null,
  ]);
  useEffect(() => {
    if (sidePool.length < 2) return;
    const first = Math.floor(Math.random() * sidePool.length);
    let second = Math.floor(Math.random() * (sidePool.length - 1));
    if (second >= first) second += 1;
    setSideReels([sidePool[first], sidePool[second]]);
  }, [sidePool]);

  const onLoaderCleared = useCallback(() => setLoaderCleared(true), []);
  const onChromeReady = useCallback(() => setChromeReady(true), []);

  // Arrival on `/` from an old brand link (?view=brand, or a hash for a
  // brand section): open Brands and show its own address, /brands. Read
  // after mount so the server render hydrates cleanly; the loader covers
  // the swap.
  useEffect(() => {
    if (initialView === 'brand') return;
    const hash = window.location.hash.slice(1);
    const brand = new URLSearchParams(window.location.search).get('view') === 'brand' || BRAND_SECTIONS.includes(hash);
    if (!brand) return;
    window.history.replaceState(null, '', viewHref('brand', hash || undefined));
    setView('brand');
  }, [initialView]);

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
                <LandingServices reel={sideReels[1]} />
                <LandingProcess />
                <LandingContact />
              </>
            ) : (
              <>
                <LandingNeverAgain key="creator" view="creator" />
                <LandingBrands />
                <LandingCreators reel={sideReels[0]} />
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
