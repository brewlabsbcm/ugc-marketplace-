import Link from 'next/link';
import Logo from '@/components/shared/Logo';
import BrandContactForm from '@/components/home/BrandContactForm';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/shared/LegalPage.module.css';

export const metadata = { title: 'For Brands · blackcoffee. UGC' };

export default function ForBrandsPage() {
  return (
    <div className={styles.page}>
      <div className={styles.top}>
        <Link href={ROUTES.home} className={styles.brand}>
          <Logo height={18} />
        </Link>
      </div>

      <div className={styles.body}>
        <h1 className={styles.title}>Tell us about your campaign</h1>
        <p className={styles.updated}>We&rsquo;ll get back to you shortly</p>

        <p>
          Whether you know exactly what you need or you&rsquo;re still figuring it out, send us a note and someone
          from BlackCoffee Media will reach out to talk through creators, timelines, and budget.
        </p>

        <BrandContactForm />
      </div>
    </div>
  );
}
