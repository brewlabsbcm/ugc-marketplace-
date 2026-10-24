'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';

let lenis: Lenis | null = null;
let locked = false;

/**
 * Freezes page scrolling, smooth or native, while something owns the
 * screen (the landing loader, the reel player). Safe to call before
 * SmoothScroll mounts: a lock set first is applied the moment Lenis starts,
 * so effect order between the two never matters.
 */
export function setScrollLocked(next: boolean) {
  locked = next;
  document.body.style.overflow = next ? 'hidden' : '';
  if (next) lenis?.stop();
  else lenis?.start();
}

/**
 * Scrolls the page to `y`, through Lenis when it is running so the glide
 * matches every other in-page jump. `immediate` jumps without a glide.
 * Lenis is resized first: called right after content changes, its scroll
 * limit would otherwise still be the old page's and clamp the target.
 */
export function scrollPageTo(y: number, immediate = false) {
  if (lenis) {
    lenis.resize();
    lenis.scrollTo(y, { immediate, force: true });
  }
  else window.scrollTo({ top: y, behavior: 'auto' });
}

/**
 * Smooth scrolling, driven off the GSAP ticker rather than its own rAF loop
 * so ScrollTrigger and Lenis advance in the same frame. Two loops is what
 * makes reveals land a frame behind the scroll position and read as
 * out of sync.
 *
 * In-page anchor links (`href="#contact"`) glide through Lenis too, and
 * honour each target's scroll-margin-top.
 *
 * Under prefers-reduced-motion Lenis never starts, so the browser's own
 * scrolling is left completely alone.
 */
export default function SmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return;

    gsap.registerPlugin(ScrollTrigger);

    const instance = new Lenis({ duration: 1.05, smoothWheel: true, anchors: true });
    lenis = instance;
    if (locked) instance.stop();

    const update = (time: number) => instance.raf(time * 1000);
    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);

    instance.on('scroll', ScrollTrigger.update);

    return () => {
      gsap.ticker.remove(update);
      gsap.ticker.lagSmoothing(500, 33);
      instance.destroy();
      if (lenis === instance) lenis = null;
    };
  }, []);

  return null;
}
