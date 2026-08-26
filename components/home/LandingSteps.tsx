'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ROUTES } from '@/lib/routes';
import { prefersReducedMotion } from '@/lib/animation/gsapConfig';
import styles from './LandingSteps.module.css';

interface Step {
  k: string;
  title: string;
  say: string;
  p1: string;
  p2: string;
  ini: string;
  tag: string;
}

const STEPS: Step[] = [
  {
    k: '01',
    title: 'You apply',
    say: 'Niches, formats, languages, rate. Two links to your best work.',
    p1: '#5C3722',
    p2: '#160F0C',
    ini: '01',
    tag: '4 minutes',
  },
  {
    k: '02',
    title: 'You go on the roster',
    say: 'Brands see the work. Your handle stays with us.',
    p1: '#4A2A1B',
    p2: '#150F0C',
    ini: '02',
    tag: 'Masked',
  },
  {
    k: '03',
    title: 'A brief that fits lands',
    say: 'Only when the category, language and format are already yours.',
    p1: '#6B4126',
    p2: '#1B1210',
    ini: '03',
    tag: 'Matched',
  },
  {
    k: '04',
    title: 'You shoot, we hold the client',
    say: 'Scope, revisions and rights fixed before the camera comes out.',
    p1: '#33231C',
    p2: '#0F0B09',
    ini: '04',
    tag: 'In writing',
  },
  {
    k: '05',
    title: "You're paid in fifteen days",
    say: 'You invoice us, not the brand. On cycle, slow client or not.',
    p1: '#7A5233',
    p2: '#1A1210',
    ini: '05',
    tag: '15 days',
  },
];

export default function LandingSteps() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const followRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Step | null>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const fine = matchMedia('(pointer: fine)').matches;
    if (!fine || prefersReducedMotion()) return;

    const section = sectionRef.current;
    const follow = followRef.current;
    if (!section || !follow) return;

    let fx = 0;
    let fy = 0;
    let tx = 0;
    let ty = 0;
    let armed = false;
    let raf = 0;

    const onMove = (e: MouseEvent) => {
      const r = section.getBoundingClientRect();
      tx = e.clientX - r.left;
      ty = e.clientY - r.top;
      if (!armed) {
        fx = tx;
        fy = ty;
        armed = true;
      }
    };

    const loop = () => {
      fx += (tx - fx) * 0.12;
      fy += (ty - fy) * 0.12;
      follow.style.left = `${fx}px`;
      follow.style.top = `${fy}px`;
      raf = requestAnimationFrame(loop);
    };

    section.addEventListener('mousemove', onMove);
    raf = requestAnimationFrame(loop);

    return () => {
      section.removeEventListener('mousemove', onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section className={styles.steps} ref={sectionRef} onMouseLeave={() => setOn(false)}>
      <div className={styles.stephead}>
        <span className={styles.eyebrow}>Application to payout</span>
        <span className={styles.mono}>Hover a step</span>
      </div>

      <div
        className={styles.follow}
        ref={followRef}
        data-on={on || undefined}
        style={active ? ({ '--p1': active.p1, '--p2': active.p2 } as React.CSSProperties) : undefined}
      >
        <em>{active?.tag ?? 'Roster'}</em>
        <b>{active?.ini ?? 'BC'}</b>
      </div>

      {STEPS.map((step) => (
        <Link
          key={step.k}
          href={ROUTES.becomeCreator}
          data-cur="Apply"
          className={styles.row}
          onMouseEnter={() => {
            setActive(step);
            setOn(true);
          }}
        >
          <div className={styles.k}>{step.k}</div>
          <h3>{step.title}</h3>
          <div className={styles.say}>{step.say}</div>
        </Link>
      ))}
    </section>
  );
}
