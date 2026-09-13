'use client';

import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import styles from './LandingSteps.module.css';

interface Step {
  k: string;
  title: string;
  say: string;
}

const STEPS: Step[] = [
  {
    k: '01',
    title: 'You apply',
    say: 'Niches, formats, languages, rate. Two links to your best work.',
  },
  {
    k: '02',
    title: 'You go on the roster',
    say: 'Brands see the work. Your handle stays with us.',
  },
  {
    k: '03',
    title: 'A brief that fits lands',
    say: 'Only when the category, language and format are already yours.',
  },
  {
    k: '04',
    title: 'You shoot, we hold the client',
    say: 'Scope, revisions and rights fixed before the camera comes out.',
  },
  {
    k: '05',
    title: "You're paid in fifteen days",
    say: 'You invoice us, not the brand. On cycle, slow client or not.',
  },
];

export default function LandingSteps() {
  return (
    <section className={styles.steps}>
      <div className={styles.stephead}>
        <span className={styles.eyebrow}>Application to payout</span>
      </div>

      {STEPS.map((step) => (
        <Link key={step.k} href={ROUTES.becomeCreator} className={styles.row}>
          <div className={styles.k}>{step.k}</div>
          <h3>{step.title}</h3>
          <div className={styles.say}>{step.say}</div>
        </Link>
      ))}
    </section>
  );
}
