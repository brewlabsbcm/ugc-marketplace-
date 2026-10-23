'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import LandingHeader from './LandingHeader';
import LandingFooter from './LandingFooter';
import BrandContactForm from './BrandContactForm';
import HeroScene from './hero3d/HeroScene';
import { ROUTES } from '@/lib/routes';
import { cx } from '@/lib/utils';
import homeStyles from './HomePage.module.css';
import heroStyles from './LandingHero.module.css';
import styles from './BrandLanding.module.css';

/**
 * The brand landing page (Brand tab). Its own hero — brand copy over the
 * same wall of real creator reels, shown settled with no loader (the
 * entrance belongs to the creator page) — then the campaign inquiry form
 * that used to be this whole page.
 */
export default function BrandLanding() {
  const [chromeReady, setChromeReady] = useState(false);
  const onChromeReady = useCallback(() => setChromeReady(true), []);
  const noop = useCallback(() => {}, []);

  const intro = cx(heroStyles.intro, chromeReady && heroStyles.introReady);

  return (
    <div className={homeStyles.root}>
      <div className={homeStyles.vignette} />
      <LandingHeader active="brand" />

      <main>
        <section className={heroStyles.hero}>
          <HeroScene intro={false} onLoaderCleared={noop} onChromeReady={onChromeReady} />

          <div className={heroStyles.hwrap}>
            <div className={cx(heroStyles.heyebrow, intro)}>
              <span className={heroStyles.lead}>For brands</span>
              <span>Creators on call</span>
            </div>

            <h1 className={cx(heroStyles.big, intro)}>
              <span className={heroStyles.line}>Brief it.</span>
              <span className={heroStyles.line}>We cast it.</span>
              <span className={cx(heroStyles.line, heroStyles.stroke)}>You post it.</span>
            </h1>

            <div className={cx(heroStyles.hfoot, chromeReady && heroStyles.hfootReady)}>
              <p>
                Tell us what you need. We match the right creators from the roster, run the shoot end to end, and hand
                you ready-to-post UGC.
              </p>
              <div className={heroStyles.ctaGroup}>
                <Link href={ROUTES.login} className={heroStyles.ctaSecondary}>
                  <span>Brand login</span>
                </Link>
                <a href="#campaign" className={heroStyles.cta}>
                  <span>Start a campaign</span>
                  <span>&rarr;</span>
                </a>
              </div>
            </div>
          </div>

          <div className={cx(heroStyles.cue, intro)}>
            <i />
            Scroll
          </div>
        </section>

        <section id="campaign" className={styles.contact}>
          <div className={styles.contactIntro}>
            <p className={styles.eyebrow}>Start a campaign</p>
            <h2 className={styles.title}>Tell us about your campaign</h2>
            <p className={styles.copy}>
              Whether you know exactly what you need or you&rsquo;re still figuring it out, send us a note and someone
              from BlackCoffee Media will reach out to talk through creators, timelines, and budget.
            </p>
          </div>
          <div className={styles.formWrap}>
            <BrandContactForm />
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
