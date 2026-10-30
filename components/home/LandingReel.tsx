'use client';

import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import { pickSource, type Reel } from './hero3d/reels';
import styles from './LandingReel.module.css';

/** One real reel's silent preview beside a section's heading (Creators,
 *  What we make for brands), loaded and played only once it is on screen.
 *  Decorative: the hero is where reels are watched. Under reduced motion it
 *  stays on its poster. Hidden on narrow screens, where the section stacks. */
export default function LandingReel({ reel }: { reel: Reel }) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || prefersReducedMotion()) return;
    // Starts once it is well into view, not as it scrolls past the edge:
    // a video's first play spins up a decoder, and that shouldn't land on
    // a frame where someone is flicking through the page.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!video.getAttribute('src')) {
            const src = pickSource(video, reel.preview);
            if (src) video.src = src;
          }
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.6 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [reel]);

  return (
    <div className={styles.reel} aria-hidden="true">
      <video
        ref={videoRef}
        className={styles.reelVideo}
        poster={reel.poster ?? undefined}
        muted
        loop
        playsInline
        preload="none"
      />
    </div>
  );
}

