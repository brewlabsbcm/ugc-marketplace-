import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import AdminShell from '@/components/admin/AdminShell';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import CreatorPreviewButton from '@/components/admin/CreatorPreviewButton';
import InviteCreatorButton from '@/components/admin/InviteCreatorButton';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorHistory } from '@/lib/data/creatorHistory';
import { stageTone } from '@/lib/journeyStage';
import { formatFollowers } from '@/lib/sampleLinks';
import { ROUTES } from '@/lib/routes';
import { formatDate, formatINR } from '@/lib/utils';
import styles from '@/components/admin/admin.module.css';

export const metadata = { title: 'Creator · blackcoffee. UGC' };

const APPLICATION_LABEL = { pending: 'Waiting', shortlisted: 'Shortlisted', declined: 'Declined' } as const;

/** One creator's record across BCN: track record, every campaign and where
 *  it stands, every application, and every email sent. */
export default async function CreatorHistoryPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const owner = session.role === 'owner';
  const history = await getCreatorHistory(params.id, { includePayment: owner });
  if (!history) notFound();
  const { creator, campaigns, applications, emails, stats, payout, address } = history;
  const followers = Math.max(0, ...creator.social_profiles.map((p) => p.follower_count ?? 0));
  const briefHref = (brandId: string, briefId: string) => `${ROUTES.admin.brands}/${brandId}/briefs/${briefId}?tab=actions`;

  return (
    <AdminShell
      pageTitle={creator.full_name}
      pageSub={[creator.city, creator.categories.map((c) => c.label).join(', '), followers ? `${formatFollowers(followers)} followers` : null]
        .filter(Boolean)
        .join(' · ')}
      sessionEmail={session.email}
    >
      <div className={styles.card}>
        <div className={styles.sectionHead}>
          <span className={styles.filterBar} style={{ marginBottom: 0 }}>
            <StatusPill status={creator.status} />
            <span className={styles.muted}>
              {[creator.email, creator.phone].filter(Boolean).join(' · ') || 'No contact details yet'}
            </span>
          </span>
          <span className={styles.ctaGroup}>
            {!creator.auth_user_id && creator.status === 'approved' && (
              <InviteCreatorButton creatorId={creator.id} name={creator.full_name} email={creator.email} />
            )}
            <CreatorPreviewButton creator={creator} />
            <Button variant="ghost" size="small" href={`${ROUTES.admin.creators}/${creator.id}/edit`}>
              Edit profile
            </Button>
          </span>
        </div>
        <div className={styles.statGrid} style={{ marginBottom: 0, marginTop: '1rem' }}>
          <div>
            <p className={styles.detailLabel}>Campaigns</p>
            <p className={styles.detailValue}>
              {stats.completed} of {stats.campaigns} completed
            </p>
          </div>
          <div>
            <p className={styles.detailLabel}>Videos on time</p>
            <p className={styles.detailValue}>
              {stats.onTimeRate === null ? 'No dated videos yet' : `${Math.round(stats.onTimeRate * 100)}%`}
            </p>
          </div>
          <div>
            <p className={styles.detailLabel}>Earnings</p>
            <p className={styles.detailValue}>
              {formatINR(stats.paid)} paid{stats.owed > 0 && ` · ${formatINR(stats.owed)} owed`}
            </p>
          </div>
        </div>
      </div>

      <div className={styles.card}>
        <p className={styles.cardTitle}>{owner ? 'Payment and shipping' : 'Shipping'}</p>
        <p className={styles.muted}>{owner ? 'Only BCN owners see payment details. Brands never see either.' : 'Brands never see this.'}</p>
        <div className={styles.statGrid} style={{ marginBottom: 0, marginTop: '1rem' }}>
          {owner && (
            <div>
              <p className={styles.detailLabel}>Payment details</p>
              {payout ? (
                <p className={styles.detailValue}>
                  {[
                    payout.upi_id && `UPI: ${payout.upi_id}`,
                    payout.account_holder_name,
                    payout.bank_name,
                    payout.account_number && `A/c ${payout.account_number}`,
                    payout.ifsc && `IFSC ${payout.ifsc}`,
                    payout.pan_number && `PAN ${payout.pan_number}`,
                  ]
                    .filter(Boolean)
                    .map((line) => (
                      <span key={line as string} style={{ display: 'block' }}>
                        {line}
                      </span>
                    ))}
                </p>
              ) : (
                <p className={styles.muted}>Not shared yet.</p>
              )}
            </div>
          )}
          <div>
            <p className={styles.detailLabel}>Shipping address</p>
            {address ? (
              <p className={styles.detailValue}>
                {address.recipient_name}
                <span style={{ display: 'block' }}>
                  {[address.address_line1, address.address_line2, address.city, address.state, address.pincode]
                    .filter(Boolean)
                    .join(', ')}
                </span>
                <span style={{ display: 'block' }}>{address.phone}</span>
              </p>
            ) : (
              <p className={styles.muted}>Not shared yet.</p>
            )}
          </div>
        </div>
      </div>

      <div className={styles.card}>
        <p className={styles.cardTitle}>Campaigns ({campaigns.length})</p>
        {campaigns.length === 0 ? (
          <p className={styles.muted}>Not on any brief yet.</p>
        ) : (
          <div className={styles.historyTable}>
            {campaigns.map((c) => (
              <Link key={c.briefId} href={briefHref(c.brandId, c.briefId)} className={styles.historyRow}>
                <span className={styles.inboxMain}>
                  <span className={styles.name}>{c.briefTitle}</span>
                  <span className={styles.muted}>{c.brandName}</span>
                </span>
                <StatusPill status={c.stage} tone={stageTone(c.stage)} label={c.stage} />
                <span className={styles.muted}>
                  {c.videoDueDate ? `Video due ${formatDate(c.videoDueDate)}` : 'No due date'}
                </span>
                <span className={styles.muted}>
                  {c.pay !== null ? formatINR(c.pay) : 'Pay not set'}
                  {c.paymentCompletedAt ? ' · paid' : c.completedAt ? ' · owed' : ''}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className={styles.card}>
        <p className={styles.cardTitle}>Applications through Find work ({applications.length})</p>
        {applications.length === 0 ? (
          <p className={styles.muted}>No applications yet.</p>
        ) : (
          <div className={styles.historyTable}>
            {applications.map((a) => (
              <Link key={a.briefId} href={briefHref(a.brandId, a.briefId)} className={styles.historyRow}>
                <span className={styles.name}>{a.briefTitle}</span>
                <span>{APPLICATION_LABEL[a.status]}</span>
                <span />
                <span className={styles.muted}>Applied {formatDate(a.appliedAt)}</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className={styles.card}>
        <p className={styles.cardTitle}>Emails sent ({emails.length})</p>
        {emails.length === 0 ? (
          <p className={styles.muted}>None recorded yet. Every email from now on is listed here.</p>
        ) : (
          <ul className={styles.timeline}>
            {emails.map((e) => (
              <li key={e.id} className={styles.timelineItem} data-kind="email">
                <span className={styles.muted}>{formatDate(e.at)}</span>
                <p className={styles.timelineText}>
                  {e.subject}
                  {!e.delivered && <span className={styles.overdueBadge}> Not delivered</span>}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AdminShell>
  );
}
