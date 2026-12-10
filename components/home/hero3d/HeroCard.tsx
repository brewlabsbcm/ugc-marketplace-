import { Play } from '@/components/shared/glyphs';
import type { Reel } from './reels';
import styles from './HeroRing.module.css';

/**
 * One card's markup. Deliberately static/declarative, position, depth,
 * opacity and visibility are written imperatively onto these same DOM
 * nodes by HeroRing's own animation loop (see its cardRefs/videoRefs),
 * not re-rendered through React every frame. Re-posing up to 16 of these
 * on every tick of a drag/spring/auto-spin loop is exactly the kind of
 * hot path React's render cycle is the wrong tool for.
 *
 * The card is a button: selecting it turns the ring to bring it to the
 * centre, then opens it in the player with sound.
 */
export default function HeroCard({
  reel,
  slot,
  onSelect,
  cardRef,
  buttonRef,
  videoRef,
}: {
  reel: Reel;
  slot: number;
  onSelect: (slot: number) => void;
  cardRef: (el: HTMLDivElement | null) => void;
  buttonRef: (el: HTMLButtonElement | null) => void;
  videoRef: (el: HTMLVideoElement | null) => void;
}) {
  return (
    <div ref={cardRef} className={styles.card}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.cardButton}
        onClick={() => onSelect(slot)}
        aria-label={`Watch ${reel.label} with sound`}
      >
        <video
          ref={videoRef}
          className={styles.cardVideo}
          poster={reel.poster ?? undefined}
          muted
          loop
          playsInline
          preload="none"
        />
        <span className={styles.cardPlay} aria-hidden="true">
          <Play size={18} strokeWidth={0} fill="currentColor" />
        </span>
      </button>
    </div>
  );
}
