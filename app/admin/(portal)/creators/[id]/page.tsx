import { notFound } from 'next/navigation';
import { can } from '@/lib/permissions';
import Link from 'next/link';
import AdminShell from '@/components/admin/AdminShell';
import { createAdminClient } from '@/lib/supabase/admin';
import Button from '@/components/shared/Button';
import StatusPill from '@/components/shared/StatusPill';
import CreatorPreviewButton from '@/components/admin/CreatorPreviewButton';
import InviteCreatorButton from '@/components/admin/InviteCreatorButton';
import ApplicationDecision from '@/components/admin/ApplicationDecision';
import { requireAdmin } from '@/lib/admin/guard';
import { getCreatorHistory } from '@/lib/data/creatorHistory';
import { stageTone } from '@/lib/journeyStage';
import { formatFollowers } from '@/lib/sampleLinks';
import { ROUTES } from '@/lib/routes';
import InstagramStats from '@/components/shared/InstagramStats';
import { getInstagramByCreator } from '@/lib/data/instagram';
import { formatDate, formatINR } from '@/lib/utils';
import styles from '@/components/admin/admin.module.css';

export const metadata = { title: 'Creator · blackcoffee network' };

const APPLICATION_LABEL = { pending: 'Waiting', shortlisted: 'Shortlisted', declined: 'Declined' } as const;

/** One creator's record across BCN: track record, every campaign and where
 *  it stands, every application, and every email sent. */
export default async function CreatorHistoryPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const session = await requireAdmin();

  const owner = can(session.role, 'payments.bank_and_pan');
  const [history, verified] = await Promise.all([
    getCreatorHistory(params.id, { includePayment: owner }),
    getInstagramByCreator([params.id]),
  ]);
  if (!history) notFound();
  const instagram = verified.get(params.id) ?? null;
  const { creator, campaigns, applications, emails, stats, payout, address } = history;
  const followers = Math.max(0, ...creator.social_profiles.map((p) => p.follower_count ?? 0));
  const briefHref = (brandId: string, briefId: string) => `${ROUTES.admin.brands}/${brandId}/briefs/${briefId}?tab=actions`;

  // An applicant: back to Applications, and Prev / Next through the queue
  // (oldest first, as the list shows them), so six applications are six clicks.
  const applying = creator.status === 'applied' || creator.status === 'in_review';
  const { data: queue } = applying
    ? await createAdminClient().from('creators').select('id').in('status', ['applied', 'in_review']).order('created_at')
    : { data: null };
  const at = queue ? queue.findIndex((q) => q.id === creator.id) : -1;
  const prevId = queue && at > 0 ? queue[at - 1].id : null;
  const nextId = queue && at >= 0 && at < queue.length - 1 ? queue[at + 1].id : null;

  return (
    <AdminShell
      pageTitle={creator.full_name}
      pageSub={[creator.city, creator.categories.map((c) => c.label).join(', '), followers ? `${formatFollowers(followers)} followers` : null]
        .filter(Boolean)
        .join(' · ')}
      back={applying ? { href: ROUTES.admin.creators, label: 'Applications' } : { href: `${ROUTES.admin.creators}?tab=all`, label: 'All creators' }}
      actions={
        applying && queue && queue.length > 1 ? (
          <span className={styles.ctaGroup}>
            <span className={styles.muted}>
              {at + 1} of {queue.length}
            </span>
            <Button variant="ghost" size="small" href={prevId ? `${ROUTES.admin.creators}/${prevId}` : undefined} disabled={!prevId}>
              Prev
            </Button>
            <Button variant="ghost" size="small" href={nextId ? `${ROUTES.admin.creators}/${nextId}` : undefined} disabled={!nextId}>
              Next
            </Button>
          </span>
        ) : undefined
      }
    >
      {applying && can(session.role, 'creators.approve') && <ApplicationDecision creatorId={creator.id} name={creator.full_name} nextId={nextId ?? prevId} />}
      <div className={styles.card}>
        <div className={styles.sectionHead}>
          <span className={`${styles.filterBar} u-mb-0`}>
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
        <div className={`${styles.statGrid} u-mb-0 u-mt-4`}>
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

      {instagram ? (
        <div className="u-mb-5">
          <InstagramStats data={instagram} />
        </div>
      ) : (
        <p className={`${styles.muted} u-mb-5`}>Instagram not verified.</p>
      )}

      <div className={styles.card}>
        <p className={styles.cardTitle}>{owner ? 'Payment and shipping' : 'Shipping'}</p>
        <p className={styles.muted}>{owner ? 'Visible to Super Admins and Finance + HR only.' : 'Brands never see this.'}</p>
        <div className={`${styles.statGrid} u-mb-0 u-mt-4`}>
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
                      <span className="u-block" key={line as string}>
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
                <span className="u-block">
                  {[address.address_line1, address.address_line2, address.city, address.state, address.pincode]
                    .filter(Boolean)
                    .join(', ')}
                </span>
                <span className="u-block">{address.phone}</span>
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
                  {c.videoDueDate ? `Due ${formatDate(c.videoDueDate)}` : 'No due date'}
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
          <p className={styles.muted}>No emails yet.</p>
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
