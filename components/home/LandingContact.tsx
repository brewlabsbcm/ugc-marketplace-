'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { cx } from '@/lib/utils';
import landing from './landing.module.css';
import styles from './LandingContact.module.css';

export const CONTACT_EMAIL = 'brew@blackcoffee.media';
export const CONTACT_PHONE = { display: '+91 99207 13935', href: 'tel:+919920713935' };

/** The form brings Zod and react-hook-form with it, the heaviest code on
 *  the page, for a section near the bottom. It loads once the browser is
 *  idle after first paint, or when the section comes within a screen or so
 *  of the viewport, whichever is first, never with the page itself.
 *
 *  The idle load matters because the form's height depends on the screen
 *  width (about 880px to 1460px), so no placeholder matches it. If the form
 *  only arrived when someone scrolled near it, the section would grow in
 *  the middle of that scroll, and a jump to a section below it would land
 *  short. Loaded early, any growth
 *  happens off screen before anyone scrolls there. */
const ContactForm = dynamic(() => import('./ContactForm'), {
  ssr: false,
  loading: () => <div className={styles.formSpace} aria-hidden="true" />,
});

export default function LandingContact() {
  const panelRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: '1200px 0px' }
    );
    observer.observe(panel);

    // Safari has no requestIdleCallback.
    const idle =
      typeof window.requestIdleCallback === 'function'
        ? window.requestIdleCallback(() => setNear(true))
        : window.setTimeout(() => setNear(true), 3000);

    return () => {
      observer.disconnect();
      if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, []);

  return (
    <section id="contact" className={landing.section} aria-labelledby="contact-title">
      <div className={cx(landing.shell, styles.layout)}>
        <div className={styles.intro}>
          <h2 id="contact-title" className={landing.title}>
            Start a campaign.
          </h2>
          <p className={landing.lede}>
            Tell us what you&rsquo;re launching. We&rsquo;ll come back with creator options and a plan for your first
            batch of content.
          </p>
        </div>

        <div ref={panelRef} className={styles.panel}>
          {near ? <ContactForm /> : <div className={styles.formSpace} aria-hidden="true" />}
        </div>
      </div>
    </section>
  );
}
