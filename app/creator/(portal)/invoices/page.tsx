import Link from 'next/link';
import CreatorShell from '@/components/creator/CreatorShell';
import InvoiceDocument from '@/components/shared/InvoiceDocument';
import SendInvoice from '@/components/creator/SendInvoice';
import StatusPill from '@/components/shared/StatusPill';
import { requireCreator } from '@/lib/auth/current';
import { getMyCampaignMoney } from '@/lib/data/creatorMoney';
import { formatDate } from '@/lib/utils';
import { creatorCampaignOverviewPath, ROUTES } from '@/lib/routes';
import { workText } from '@/lib/pieces';
import styles from '@/components/creator/Offers.module.css';

export const metadata = { title: 'Invoices · blackcoffee network' };

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

function Check({ ok, children, fix }: { ok: boolean; children: React.ReactNode; fix?: { href: string; label: string } }) {
  return (
    <li>
      <StatusPill status={ok ? 'approved' : 'pending'} label={ok ? 'Done' : 'To do'} /> {children}
      {!ok && fix && (
        <>
          {' '}
          <Link href={fix.href}>{fix.label}</Link>
        </>
      )}
    </li>
  );
}

/**
 * One invoice per campaign, made by the platform from the creator's saved
 * details and the fees they agreed. It unlocks once every video is approved,
 * the campaign agreement is signed and their PAN, address and bank are
 * saved; until then the page says exactly what's left.
 */
export default async function CreatorInvoicesPage() {
  const creator = await requireCreator();
  const { campaigns, details, nextNumber, missing } = await getMyCampaignMoney(creator);
  const payTab = `${ROUTES.creator.profile}?tab=bank`;

  return (
    <CreatorShell pageTitle="Invoices" back={{ href: ROUTES.creator.earnings, label: 'Earnings' }}>
      {missing || campaigns.length === 0 ? (
        <p className={styles.empty}>Nothing to invoice yet.</p>
      ) : (
        <div className={styles.list}>
          {campaigns.map((c) => (
            <article key={c.campaignId} className={styles.card}>
              <div className={styles.from}>{c.brandName}</div>
              <h2 className={styles.title}>
                <Link href={creatorCampaignOverviewPath(c.campaignId)}>{c.campaignName}</Link>
              </h2>
              <p className={styles.meta}>
                {c.lines.map((l) => `${workText(l.work)}, ${l.title}`).join(' · ')} · {inr(c.total)}
              </p>

              {c.ended ? (
                <p className={styles.waiting}>
                  {c.ended.amount === 0 ? 'Your work on this campaign has ended.' : c.ended.paidOn ? `${inr(c.ended.amount)} paid ${formatDate(c.ended.paidOn)}${c.ended.reference ? ` · UTR ${c.ended.reference}` : ''}` : `BCN will pay you ${inr(c.ended.amount)}. No invoice needed.`}
                </p>
              ) : c.payment ? (
                <p className={styles.waiting}>
                  Paid {formatDate(c.payment.paid_on)}
                  {c.payment.reference ? ` · UTR ${c.payment.reference}` : ''}
                </p>
              ) : c.invoice?.status === 'sent' || c.invoice?.status === 'approved' ? (
                <p className={styles.waiting}>Invoice {c.invoice.number} sent {formatDate(c.invoice.sent_at)}. BCN pays within 15 days.</p>
              ) : null}

              {c.invoice?.status === 'returned' && (
                <p className={styles.deadline}>
                  Sent back: {c.invoice.return_reason}
                </p>
              )}

              {!c.ended && !c.canInvoice && !c.payment && c.invoice?.status !== 'sent' && (
                <>
                  <div className={styles.eyebrow}>Before you can invoice</div>
                  <ul className={styles.checklist}>
                    {c.lines.map((l) => (
                      <Check key={l.briefId} ok={l.approved >= l.pieces}>
                        {l.title}: {Math.min(l.approved, l.pieces)} of {l.pieces} approved
                      </Check>
                    ))}
                    <Check ok={c.agreementSigned} fix={{ href: ROUTES.creator.briefs, label: 'Sign it' }}>
                      Campaign agreement signed
                    </Check>
                    <Check ok={details.legalName && details.pan} fix={{ href: payTab, label: 'Add them' }}>
                      Legal name and PAN
                    </Check>
                    <Check ok={details.address} fix={{ href: payTab, label: 'Add it' }}>
                      Billing address
                    </Check>
                    <Check ok={details.bank} fix={{ href: payTab, label: 'Add it' }}>
                      Bank account
                    </Check>
                  </ul>
                </>
              )}

              {c.canInvoice && c.draft && !c.payment && c.invoice?.status !== 'sent' && (
                <>
                  <div className={styles.eyebrow}>Your invoice, ready to check</div>
                  <InvoiceDocument data={c.draft} preview={{ number: nextNumber, date: formatDate(new Date().toISOString()) }} />
                  <SendInvoice campaignId={c.campaignId} suggested={nextNumber} total={inr(c.draft.invoice.total)} />
                </>
              )}

              {c.sent && (c.invoice?.status === 'sent' || c.payment) && (
                <details className={styles.history}>
                  <summary>See invoice {c.sent.invoice.number}</summary>
                  <InvoiceDocument data={c.sent} />
                </details>
              )}
            </article>
          ))}
        </div>
      )}
    </CreatorShell>
  );
}
