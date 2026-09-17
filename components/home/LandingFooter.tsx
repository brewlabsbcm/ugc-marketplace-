import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import { useClock } from './useClock';
import styles from './LandingFooter.module.css';

const EMAIL = 'brew@blackcoffee.media';

function ShakeLetters({ text }: { text: string }) {
  return (
    <span className={styles.shake}>
      {Array.from(text).map((char, i) =>
        char === ' ' ? (
          ' '
        ) : (
          <span key={i} className={styles.letter} style={{ '--i': i } as React.CSSProperties}>
            {char}
          </span>
        )
      )}
    </span>
  );
}

export default function LandingFooter() {
  const time = useClock();

  return (
    <footer className={styles.footer}>
      <div className={styles.fgrid}>
        <div className={styles.fmain}>
          <span className={styles.mono}>Ready when you are</span>
          <br />
          <a className={styles.big} href={`mailto:${EMAIL}`}>
            <ShakeLetters text={EMAIL} />
          </a>
          <p className={styles.tagline}>We bring the brands, the brief and the money. You bring the camera.</p>
        </div>

        <div className={styles.fcol}>
          <span className={styles.colLabel}>Get started</span>
          <Link href={ROUTES.becomeCreator}>Apply to the roster</Link>
          <Link href={ROUTES.creator.login}>Creator login</Link>
        </div>

        <div className={styles.fcol}>
          <span className={styles.colLabel}>Find us</span>
          <a href="tel:+919920713935">+91 99207 13935</a>
          <a href="https://blackcoffee.media/" target="_blank" rel="noopener noreferrer">
            blackcoffee.media
          </a>
        </div>
      </div>
      <div className={styles.fbase}>
        <span>&copy; {new Date().getFullYear()} BlackCoffee Media LLP</span>
        <span>Vadodara &middot; Mumbai</span>
        <span>{time ? `IST ${time}` : ''}</span>
        <span className={styles.legal}>
          <Link href={ROUTES.privacy}>Privacy</Link>
          <Link href={ROUTES.terms}>Terms</Link>
        </span>
      </div>
    </footer>
  );
}
