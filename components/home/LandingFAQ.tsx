'use client';

import { useState } from 'react';
import styles from './LandingFAQ.module.css';

/** Grounded in what's actually true today — the 48-hour review window
 *  (PendingStage), the fifteen-day pay cycle and "invoice us, not the
 *  brand" (LandingSteps), and the equipment/turnaround options a creator
 *  picks at application (lib/options.ts) — not invented claims. Payout
 *  specifics beyond the pay cycle itself (rate-setting, GST/TDS) are still
 *  open per DECISIONS.md, so nothing here promises more than that. */
const FAQS = [
  {
    q: 'How long does the application take to review?',
    a: 'Usually 48 hours. A real person looks at every application.',
  },
  {
    q: 'When do I actually get paid?',
    a: "Fifteen days after you invoice us — not the brand. You're paid on that cycle whether their finance team is fast or slow.",
  },
  {
    q: 'Do I need professional equipment?',
    a: 'No. You tell us what you shoot on when you apply — phone, phone and lights, or a full camera setup — and we only send briefs that match it.',
  },
  {
    q: 'How fast do I need to turn a video around?',
    a: 'Whatever you set at application — 48 hours, 3 to 5 days, or a week or more. Briefs are matched to your pace, not the other way round.',
  },
  {
    q: 'Does it cost anything to apply or join the roster?',
    a: "No. Applying is free, and there's no fee to be on the roster.",
  },
];

export default function LandingFAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section className={styles.faq}>
      <p className={styles.eyebrow}>Questions</p>
      <div className={styles.list}>
        {FAQS.map((item, i) => {
          const isOpen = openIndex === i;
          return (
            <div key={item.q} className={styles.item}>
              <button
                type="button"
                className={styles.question}
                onClick={() => setOpenIndex(isOpen ? null : i)}
                aria-expanded={isOpen}
              >
                <span>{item.q}</span>
                <span className={styles.icon} aria-hidden="true">
                  {isOpen ? '−' : '+'}
                </span>
              </button>
              {isOpen && <p className={styles.answer}>{item.a}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
