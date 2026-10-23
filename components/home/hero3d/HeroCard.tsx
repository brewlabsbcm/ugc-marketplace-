import type { Reel } from './reels';
import { ROUTES } from '@/lib/routes';
import styles from './HeroRing.module.css';

/**
 * One card's markup. Deliberately static/declarative — position, depth,
 * opacity and visibility are written imperatively onto these same DOM
 * nodes by HeroRing's own animation loop (see its cardRefs/videoRefs),
 * not re-rendered through React every frame. Re-posing up to 16 of these
 * on every tick of a drag/spring/auto-spin loop is exactly the kind of
 * hot path React's render cycle is the wrong tool for.
 */
export default function HeroCard({
  reel,
  cardRef,
  videoRef,
}: {
  reel: Reel;
  cardRef: (el: HTMLDivElement | null) => void;
  videoRef: (el: HTMLVideoElement | null) => void;
}) {
  return (
    <div ref={cardRef} className={styles.card}>
      <a href={ROUTES.becomeCreator} className={styles.cardLink} aria-label={`${reel.label} — apply as a creator`}>
        <video ref={videoRef} className={styles.cardVideo} poster={reel.poster} muted loop playsInline preload="none" />
      </a>
    </div>
  );
}
