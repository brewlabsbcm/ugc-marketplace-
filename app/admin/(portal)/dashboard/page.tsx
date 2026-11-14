import Link from 'next/link';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import { requireAdmin } from '@/lib/admin/guard';
import { getInboxItems } from '@/lib/data/inbox';
import { listCampaigns } from '@/lib/data/campaigns';
import { getPayments } from '@/lib/data/payments';
import { ageLabel, INBOX_GROUPS, type RankedInboxItem } from '@/lib/inbox';
import { campaignStage, inr, STAGE_LABEL } from '@/lib/campaignStage';
import { ROUTES } from '@/lib/routes';
import styles from '@/components/admin/Home.module.css';

export const metadata = { title: 'Home · blackcoffee network' };

const KIND_LABEL: Partial<Record<RankedInboxItem['kind'], string>> = {
  application: 'Application',
  lead: 'Lead',
  brand_signup: 'Brand sign-up',
  counter_offer: 'Counter-offer',
  invoice: 'Invoice',
  request: 'Campaign request',
  video_review: 'Video to review',
  chase_video: 'Late video',
  brand_changes: 'Changes asked',
  check_signed: 'Agreement',
  send_agreement: 'Agreement',
  ship: 'Product to ship',
  script: 'Script to share',
  brand_message: 'Brand message',
  creator_message: 'Creator message',
  applicants: 'Applicants',
  pay: 'To pay',
};

/**
 * A calm start: one line of status, the three things that need BCN first,
 * how each live campaign is going, what's due this week, money, and what's
 * coming in. The full list is To do.
 */
export default async function AdminHomePage() {
  const session = await requireAdmin();
  const [items, campaigns, money] = await Promise.all([getInboxItems(), listCampaigns({ tab: 'live', page: 1 }), getPayments({ tab: 'to_pay', period: 'this_month', page: 1 })]);

  const overdue = items.filter((i) => i.overdueDays > 0).length;
  const first = items.slice(0, 3);
  const firstName = session.name.split(' ')[0];
  const hour = Number(new Date().toLocaleString('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }));
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });

  // The week ahead: anything with its own deadline in the next 7 days.
  const weekEnd = Date.now() + 7 * 86_400_000;
  const week = items.filter((i) => i.dueAt && Date.parse(i.dueAt) <= weekEnd).sort((a, b) => (a.dueAt! < b.dueAt! ? -1 : 1)).slice(0, 6);
  const count = (kinds: string[]) => items.filter((i) => kinds.includes(i.kind)).length;
  const groupHref = ROUTES.admin.inbox;

  return (
    <div className={styles.home}>
      <header className={styles.hello}>
        <div>
          <p className={styles.eyebrow}>{today}</p>
          <h1 className={styles.title}>
            {greeting}, {firstName}
          </h1>
          <p className={styles.sub}>
            {items.length === 0
              ? 'Nothing is waiting on BCN. A good day to plan the next campaign.'
              : `${items.length} thing${items.length === 1 ? '' : 's'} waiting on BCN${overdue ? `, ${overdue} overdue` : ''}. ${first.length > 1 ? 'Start with these.' : ''}`}
          </p>
        </div>
        <div className={styles.actions}>
          <Button href={ROUTES.admin.inbox} variant="secondary" size="small">
            Open To do
          </Button>
          <Button href={ROUTES.admin.newCampaign} size="small">
            New campaign
          </Button>
        </div>
      </header>

      {first.length > 0 && (
        <section aria-label="Needs you first" className={styles.focus}>
          {first.map((i, n) => (
            <Link key={i.key} href={i.href} className={n === 0 ? `${styles.card} ${styles.cardHot}` : styles.card}>
              <span className={styles.kind}>{KIND_LABEL[i.kind] ?? 'To do'}</span>
              <span className={styles.cardTitle}>{i.title}</span>
              <span className={styles.cardMeta}>{[i.brandName, i.briefTitle].filter(Boolean).join(' · ')}</span>
              <span className={styles.cardFoot}>
                <span className={i.overdueDays ? styles.late : styles.age}>{i.overdueDays ? `Overdue ${ageLabel(i.overdueDays).toLowerCase()}` : ageLabel(i.ageDays)}</span>
                <span className={styles.open}>Open</span>
              </span>
            </Link>
          ))}
        </section>
      )}

      <div className={styles.grid}>
        <section>
          <div className={styles.sechead}>
            <h2>Live campaigns</h2>
            <Link href={ROUTES.admin.campaigns}>All campaigns</Link>
          </div>
          {campaigns.rows.length === 0 ? (
            <p className={styles.empty}>No live campaigns. Start one from New campaign.</p>
          ) : (
            <div className={styles.campaigns}>
              {campaigns.rows.slice(0, 6).map((c) => {
                const s = c.stats;
                const st = STAGE_LABEL[campaignStage(c, s)];
                const pct = (a: number, b: number) => `${b ? Math.min(100, Math.round((a / b) * 100)) : 0}%`;
                return (
                  <Link key={c.id} href={`${ROUTES.admin.campaigns}/${c.id}`} className={styles.campaign}>
                    <span className={styles.campaignTop}>
                      <span>
                        <span className={styles.cardTitleSm}>{c.name}</span>
                        <span className={styles.cardMeta}>{c.brandName}</span>
                      </span>
                      <StatusPill status={c.status} tone={st.tone} label={st.label} />
                    </span>
                    <span className={styles.meter}>
                      <span>Videos</span>
                      <span className={styles.bar}>
                        <span style={{ width: pct(s?.videos_approved ?? 0, s?.videos_needed ?? 0) }} />
                      </span>
                      <b>
                        {s?.videos_approved ?? 0}/{s?.videos_needed ?? 0}
                      </b>
                    </span>
                    <span className={styles.meter}>
                      <span>Paid</span>
                      <span className={`${styles.bar} ${styles.barAccent}`}>
                        <span style={{ width: pct(s?.creators_paid ?? 0, s?.creators ?? 0) }} />
                      </span>
                      <b>
                        {s?.creators_paid ?? 0}/{s?.creators ?? 0}
                      </b>
                    </span>
                    {s?.open_offers ? <span className={styles.next}>{s.open_offers} offer{s.open_offers === 1 ? '' : 's'} waiting</span> : null}
                  </Link>
                );
              })}
            </div>
          )}

          <div className={styles.sechead}>
            <h2>Money</h2>
            <Link href={ROUTES.admin.payments}>Payments</Link>
          </div>
          <div className={styles.numbers}>
            <Link href={ROUTES.admin.payments}>
              <b className={money.sums.toPayCount ? styles.hot : undefined}>{inr(money.sums.toPay)}</b>
              <span>
                To pay now · {money.sums.toPayCount} invoice{money.sums.toPayCount === 1 ? '' : 's'}
              </span>
            </Link>
            <Link href={`${ROUTES.admin.payments}?tab=paid&period=this_month`}>
              <b>{inr(money.sums.paidInPeriod)}</b>
              <span>Paid this month</span>
            </Link>
          </div>
        </section>

        <aside>
          <div className={styles.sechead}>
            <h2>This week</h2>
          </div>
          <div className={styles.panel}>
            {week.length === 0 ? (
              <p className={styles.emptyPlain}>Nothing with a deadline this week.</p>
            ) : (
              week.map((i) => (
                <Link key={i.key} href={i.href} className={styles.agenda}>
                  <span className={styles.day}>{new Date(i.dueAt!).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', timeZone: 'Asia/Kolkata' })}</span>
                  <span>{i.title}</span>
                </Link>
              ))
            )}
          </div>

          <div className={styles.sechead}>
            <h2>Coming in</h2>
          </div>
          <div className={styles.numbers}>
            {[
              [count(['application']), 'Creator applications'],
              [count(['lead']), 'Leads'],
              [count(['counter_offer']), 'Counter-offers'],
              [count(['brand_signup', 'request']), 'Brand sign-ups and requests'],
            ].map(([n, label]) => (
              <Link key={label} href={groupHref}>
                <b>{n}</b>
                <span>{label}</span>
              </Link>
            ))}
          </div>
          <p className={styles.footnote}>{INBOX_GROUPS.length} kinds of work feed To do. Each opens where it’s dealt with.</p>
        </aside>
      </div>
    </div>
  );
}
