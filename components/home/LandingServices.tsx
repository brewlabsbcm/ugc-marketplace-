import { cx } from '@/lib/utils';
import { SERVICES } from '@/lib/schemas/brand-inquiry-options';
import landing from './landing.module.css';
import styles from './LandingServices.module.css';

/** Same names, same order as the contact form's "What do you need help
 *  with?" options (SERVICES), so what a brand reads here is exactly what
 *  it can pick there. */
const DESCRIPTIONS: Record<Exclude<(typeof SERVICES)[number], 'Something else'>, string> = {
  'UGC videos':
    'Phone-first videos for Reels, Shorts, product pages and ads, shot by creators who match your category and language.',
  'Creator partnerships':
    'Creators who feature your brand on their own handles, picked for the audience they reach rather than the follower count.',
  'Product seeding':
    'Your product in the hands of the right creators. We handle shipping, tracking and the follow up.',
  'UGC for paid ads':
    'Ad-ready cuts with usage rights agreed upfront, cleared for whitelisting and Spark Ads.',
};

export default function LandingServices() {
  return (
    <section id="services" className={landing.section} aria-labelledby="services-title">
      <div className={cx(landing.shell, styles.layout)}>
        <div className={styles.head}>
          <h2 id="services-title" className={landing.title}>
            What we make for brands
          </h2>
        </div>

        <ul className={styles.list}>
          {Object.entries(DESCRIPTIONS).map(([name, description]) => (
            <li key={name} className={styles.row}>
              <h3 className={styles.name}>{name}</h3>
              <p className={styles.description}>{description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
