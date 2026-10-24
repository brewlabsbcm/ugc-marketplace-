import landing from './landing.module.css';
import StackCards from './StackCards';

/** Restored from the previous landing page, for creators, now as cards
 *  that pin under the header and stack as the page scrolls; every answer
 *  is always visible. Grounded in what
 *  is true today: the 48-hour review, the fifteen-day pay cycle, and the
 *  equipment and turnaround options picked at application. */
const FAQS = [
  {
    q: 'How long does the application take to review?',
    a: 'Usually 48 hours. A real person looks at every application.',
  },
  {
    q: 'When do I actually get paid?',
    a: 'Once you invoice us, payment is processed within 15 days.',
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
  return (
    <section aria-labelledby="faq-title" style={{ paddingBottom: 'var(--lp-section-y)' }}>
      <div className={landing.shell}>
        <StackCards id="faq-title" eyebrow="Questions" cards={FAQS.map((item) => ({ title: item.q, text: item.a }))} />
      </div>
    </section>
  );
}
