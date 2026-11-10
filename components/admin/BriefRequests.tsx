import Link from 'next/link';
import DataTable, { type Column } from '@/components/shared/DataTable';
import Button from '@/components/shared/Button';
import { ageLabel } from '@/lib/inbox';
import { formatDate, formatINR } from '@/lib/utils';
import type { BriefWithBrand, ReturnedBrief } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
const briefHref = (b: { brand_id: string; id: string }) => `${ROUTES.admin.brands}/${b.brand_id}/briefs/${b.id}?tab=brief`;

/** "5 creators × 2 videos · product · up to ₹1,50,000": the request's size. */
function askedFor(b: BriefWithBrand): string {
  const size =
    b.creators_needed !== null && b.videos_needed !== null
      ? `${b.creators_needed} creators × ${b.videos_needed} video${b.videos_needed === 1 ? '' : 's'}`
      : b.creators_needed !== null
        ? `${b.creators_needed} creators`
        : b.videos_needed !== null
          ? `${b.videos_needed} video${b.videos_needed === 1 ? '' : 's'} per creator`
          : null;
  return [size, b.product_needed && 'product', b.max_budget !== null && `up to ${formatINR(b.max_budget)}`].filter(Boolean).join(' · ') || 'Not given';
}

/**
 * Briefs → Requests: briefs brands have sent, before any becomes a
 * campaign. New ones first (open one to accept, send back or decline),
 * then the ones sent back to the brand with questions, then declined.
 */
export default function BriefRequests({
  pending,
  returned,
  declined,
}: {
  pending: BriefWithBrand[];
  returned: ReturnedBrief[];
  declined: BriefWithBrand[];
}) {
  const newColumns: Column<BriefWithBrand>[] = [
    { header: 'Brand', cell: (b) => <span className={styles.name}>{b.brandName}</span> },
    {
      header: 'Request',
      cell: (b) => (
        <span>
          <Link href={briefHref(b)} className={styles.name}>
            {b.title}
          </Link>
          <span className={styles.sheetSub}>Sent {formatDate(b.created_at)}</span>
        </span>
      ),
    },
    { header: 'Asked for', cell: (b) => askedFor(b) },
    {
      header: 'Waiting',
      cell: (b) =>
        daysSince(b.created_at) === 0 ? (
          'Today'
        ) : (
          <span className={daysSince(b.created_at) >= 2 ? styles.overdueBadge : undefined}>{ageLabel(daysSince(b.created_at))}</span>
        ),
    },
    {
      header: '',
      cell: (b) => (
        <Button variant="primary" size="small" href={briefHref(b)}>
          Review
        </Button>
      ),
    },
  ];

  const returnedColumns: Column<ReturnedBrief>[] = [
    { header: 'Brand', cell: (b) => <span className={styles.name}>{b.brandName}</span> },
    {
      header: 'Request',
      cell: (b) => (
        <Link href={briefHref(b)} className={styles.name}>
          {b.title}
        </Link>
      ),
    },
    { header: 'Your questions', cell: (b) => <span className={styles.inboxDetail}>{b.returnNote}</span> },
    { header: 'Sent back', cell: (b) => formatDate(b.returnedAt) },
    {
      header: '',
      cell: (b) => (
        <Button variant="ghost" size="small" href={briefHref(b)}>
          Open
        </Button>
      ),
    },
  ];

  const declinedColumns: Column<BriefWithBrand>[] = [
    { header: 'Brand', cell: (b) => b.brandName },
    {
      header: 'Request',
      cell: (b) => (
        <Link href={briefHref(b)} className={styles.name}>
          {b.title}
        </Link>
      ),
    },
    { header: 'Sent', cell: (b) => formatDate(b.created_at) },
  ];

  return (
    <div>
      <div className={styles.sectionHead}>
        <p className={styles.sectionTitle}>New requests ({pending.length})</p>
        <Button href={`${ROUTES.admin.briefs}/new`} size="small">
          New brief
        </Button>
      </div>
      <div className={styles.tableScroll}>
        <DataTable
          columns={newColumns}
          rows={pending}
          emptyLabel="No new requests. When a brand sends a brief, it lands here first."
        />
      </div>

      {returned.length > 0 && (
        <>
          <p className={styles.sectionTitle} style={{ margin: '2.4rem 0 0.4rem' }}>
            With the brand ({returned.length})
          </p>
          <p className={styles.muted} style={{ marginBottom: '1rem' }}>
            Sent back with your questions. They come back to New requests when the brand sends them again.
          </p>
          <div className={styles.tableScroll}>
            <DataTable columns={returnedColumns} rows={returned} />
          </div>
        </>
      )}

      {declined.length > 0 && (
        <details className={styles.editDetails}>
          <summary>Declined ({declined.length})</summary>
          <div className={styles.tableScroll}>
            <DataTable columns={declinedColumns} rows={declined} />
          </div>
        </details>
      )}
    </div>
  );
}
