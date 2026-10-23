'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { cx } from '@/lib/utils';
import landing from './landing.module.css';
import styles from './LandingContact.module.css';

export const CONTACT_EMAIL = 'brew@blackcoffee.media';
export const CONTACT_PHONE = { display: '+91 99207 13935', href: 'tel:+919920713935' };

/** The form brings Zod and react-hook-form with it, the heaviest code on
 *  the page, for a section at the very bottom. It loads once the section
 *  is within a screen or so of the viewport instead of with the page. */
const ContactForm = dynamic(() => import('./ContactForm'), { ssr: false });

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
    return () => observer.disconnect();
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

          <dl className={styles.direct}>
            <div>
              <dt>Prefer email?</dt>
              <dd>
                <a className={landing.textLink} href={`mailto:${CONTACT_EMAIL}`}>
                  {CONTACT_EMAIL}
                </a>
              </dd>
            </div>
            <div>
              <dt>Or call</dt>
              <dd>
                <a className={landing.textLink} href={CONTACT_PHONE.href}>
                  {CONTACT_PHONE.display}
                </a>
              </dd>
            </div>
          </dl>
        </div>

        <div ref={panelRef} className={styles.panel}>
          {near ? <ContactForm /> : <div className={styles.formSpace} aria-hidden="true" />}
        </div>
      </div>
    </section>
  );
}
