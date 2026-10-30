import { cx } from '@/lib/utils';
import { SERVICES } from '@/lib/schemas/brand-inquiry-options';
import LandingSteps from './LandingSteps';
import LandingReel from './LandingReel';
import type { Reel } from './hero3d/reels';
import landing from './landing.module.css';
import styles from './LandingServices.module.css';

/** Same names, same order as the contact form's "What do you need help
 *  with?" options (SERVICES), so what a brand reads here is exactly what
 *  it can pick there. Kept short: they sit in the list's mono note column. */
const DESCRIPTIONS: Record<Exclude<(typeof SERVICES)[number], 'Something else'>, string> = {
  'UGC videos': 'Phone-first videos for Reels, Shorts, product pages and ads.',
  'Creator partnerships': 'Creators who feature you on their own handles, picked for their audience.',
  'Product seeding': 'Your product with the right creators. Shipping and follow-up on us.',
  'UGC for paid ads': 'Ad-ready cuts, usage rights agreed upfront, cleared for Spark Ads.',
};

/** The brand view's services, in the same numbered rows as the creator
 *  view's Application to payout, with a reel under the heading like the
 *  Creators band; every row glides to the contact form. */
export default function LandingServices({ reel }: { reel: Reel | null }) {
  return (
    <section id="services" className={landing.section} aria-labelledby="services-title">
      <div className={cx(landing.shell, styles.layout)}>
        <div className={styles.head}>
          <h2 id="services-title" className={landing.title}>
            What we make for brands
          </h2>
          {reel && <LandingReel key={reel.slug} reel={reel} />}
        </div>

        <LandingSteps
          eyebrow="Services"
          items={Object.entries(DESCRIPTIONS).map(([title, say]) => ({ title, say }))}
          href="#contact"
        />
      </div>
    </section>
  );
}
