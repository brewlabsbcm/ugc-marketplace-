import { cx } from '@/lib/utils';
import type { Reel } from './hero3d/reels';
import LandingReel from './LandingReel';
import LandingSteps from './LandingSteps';
import landing from './landing.module.css';
import styles from './LandingCreators.module.css';

export default function LandingCreators({ reel }: { reel: Reel | null }) {
  return (
    <section id="creators" className={cx(landing.section, styles.band)} aria-labelledby="creators-title">
      <div className={cx(landing.shell, styles.layout)}>
        <div className={styles.pitch}>
          <h2 id="creators-title" className={landing.title}>
            Creators, get paid to shoot.
          </h2>
          <p className={landing.lede}>
            Join a roster we vet by hand. We bring the brands and the briefs, hold the client, and pay you directly.
          </p>
          {reel && <LandingReel key={reel.slug} reel={reel} />}
        </div>

        <LandingSteps />
      </div>
    </section>
  );
}
