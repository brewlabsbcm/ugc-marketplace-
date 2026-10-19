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
    say: 'YOUR HANDLE, PORTFOLIO OR LINKS TO YOUR BEST WORK.',
  },
  {
    k: '02',
    title: 'You go on the roster',
    say: 'OPEN BRIEFS LAND HERE FIRST — YOU DECIDE WHICH TO CHASE.',
  },
  {
    k: '03',
    title: 'A brief that fits lands',
    say: 'ONLY WHEN THE CATEGORY, LANGUAGE AND FORMAT ARE ALREADY YOURS',
  },
  {
    k: '04',
    title: 'You shoot, we hold the client',
    say: "SCOPE, REVISIONS AND RIGHTS FIXED BEFORE THE CAMERA COMES OUT.",
  },
  {
    k: '05',
    title: "You're paid in fifteen days",
    say: "YOU INVOICE US, NOT THE BRAND. ",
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
