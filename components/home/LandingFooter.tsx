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
        <div>
          <span className={styles.mono}>Ready when you are</span>
          <br />
          <a className={styles.big} href={`mailto:${EMAIL}`} data-cur="Mail">
            <ShakeLetters text={EMAIL} />
          </a>
        </div>
        <div className={styles.flist}>
          <Link href={ROUTES.becomeCreator} data-cur="Apply">
            Apply
          </Link>
          <a href="tel:+919920713935">+91 99207 13935</a>
          <a href="https://blackcoffee.media/" target="_blank" rel="noopener noreferrer" data-cur="Visit">
            blackcoffee.media
          </a>
          <Link href={ROUTES.admin.login} data-cur="Admin">
            Admin login
          </Link>
        </div>
      </div>
      <div className={styles.fbase}>
        <span>&copy; {new Date().getFullYear()} BlackCoffee Media LLP</span>
        <span>Vadodara &middot; Mumbai</span>
        <span>{time ? `IST ${time}` : ''}</span>
      </div>
    </footer>
  );
}
