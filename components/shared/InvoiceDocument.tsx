import type { InvoiceDocumentData } from '@/lib/data/campaigns';
import { formatDate } from '@/lib/utils';
import styles from './InvoiceDocument.module.css';

/** Who every creator invoice is billed to. */
export const BILL_TO = {
  name: 'Blackcoffee Media LLP',
  address: ['HD-497, Floor 2, Plot 264-265, WeWork Vaswani Chambers', 'Dr Annie Besant Rd, Worli, Mumbai, Maharashtra 400030'],
  gstin: '27AAWFB6934C1Z6',
  pan: 'AAWFB6934C',
};

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const FORMAT: Record<string, string> = { reel: 'Instagram Reel', story: 'Story', static_post: 'Static post', youtube_short: 'YouTube Short', long_form_video: 'Long video', other: 'Video', ad_rights: 'Ad rights', posting: 'Posting on their page', paid_revision: 'Paid revision' };

/**
 * A creator's invoice to BCN, laid out like a standard invoice (the one
 * BCN's team uses): from, bill to, number and date, balance due, a line per
 * brief, totals, and where to pay. Built by the platform from the creator's
 * saved details and the fees they agreed; the same layout is the creator's
 * preview, BCN's check before paying, and the printed copy.
 */
export default function InvoiceDocument({ data, preview }: { data: InvoiceDocumentData; preview?: { number: string; date: string } }) {
  const { invoice, seller, lines, campaignName } = data;
  const number = preview?.number ?? invoice.number;
  const date = preview?.date ?? formatDate(invoice.issued_on);

  return (
    <article className={styles.paper} aria-label={`Invoice ${number}`}>
      <div className={styles.top}>
        <div>
          <b>{seller.legal_name}</b>
          {seller.address && <div>{seller.address}</div>}
          {seller.pan && (
            <div>
              <span className={styles.muted}>PAN</span> {seller.pan}
            </div>
          )}
          {seller.gstin && (
            <div>
              <span className={styles.muted}>GSTIN</span> {seller.gstin}
            </div>
          )}
          <div>{[seller.email, seller.phone].filter(Boolean).join(' · ')}</div>
        </div>
        <div className={styles.titleBlock}>
          <div className={styles.title}>INVOICE</div>
          <div className={styles.muted}># {number}</div>
        </div>
      </div>

      <div className={styles.top}>
        <div>
          <span className={styles.muted}>Bill to</span>
          <br />
          <b>{BILL_TO.name}</b>
          {BILL_TO.address.map((l) => (
            <div key={l}>{l}</div>
          ))}
          <div>
            <span className={styles.muted}>GSTIN</span> {BILL_TO.gstin} · <span className={styles.muted}>PAN</span> {BILL_TO.pan}
          </div>
        </div>
        <dl className={styles.meta}>
          <dt>Date</dt>
          <dd>{date}</dd>
          <dt>Campaign</dt>
          <dd>{campaignName}</dd>
          <dt>Payment terms</dt>
          <dd>Bank transfer</dd>
        </dl>
      </div>

      <div className={styles.due}>
        <span>Balance due</span>
        <span>{inr(invoice.total)}.00</span>
      </div>

      <table className={styles.table}>
        <thead>
          <tr>
            <th>Item</th>
            <th className={styles.r}>Qty</th>
            <th className={styles.r}>Rate</th>
            <th className={styles.r}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={`${l.brief_id}-${l.format ?? 'video'}`}>
              <td>
                <b>{l.title}</b>
                <br />
                <span className={styles.muted}>{FORMAT[l.format ?? ''] ?? 'Video'}</span>
              </td>
              <td className={styles.r}>{l.videos}</td>
              <td className={styles.r}>{inr(l.fee_per_video)}</td>
              <td className={styles.r}>{inr(l.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className={styles.totals}>
        <dt>Subtotal</dt>
        <dd>{inr(invoice.subtotal)}</dd>
        <dt>{invoice.gst_rate ? `GST ${invoice.gst_rate}%` : 'GST'}</dt>
        <dd>{invoice.gst_rate ? inr(invoice.gst_amount) : 'Not registered'}</dd>
        <dt className={styles.big}>Total</dt>
        <dd className={styles.big}>{inr(invoice.total)}</dd>
      </dl>

      <div className={styles.foot}>
        <div>
          <b>Pay to</b>
          <br />
          {seller.hidden ? (
            'Visible to owners'
          ) : (
            <>
              {seller.bank ?? 'Bank'}
              {seller.account_last4 ? ` ···· ${seller.account_last4}` : ''}
              {seller.ifsc ? ` · IFSC ${seller.ifsc}` : ''}
            </>
          )}
          <br />
          {seller.legal_name}
        </div>
      </div>
    </article>
  );
}
