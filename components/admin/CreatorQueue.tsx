'use client';

import { useState, useTransition } from 'react';
import DataTable, { type Column } from '@/components/shared/DataTable';
import StatusPill from '@/components/shared/StatusPill';
import Button from '@/components/shared/Button';
import { useConfirm } from '@/components/shared/useConfirm';
import SocialHandleList from '@/components/admin/SocialHandleList';
import { reviewCreator } from '@/app/actions/review';
import { languageLabel } from '@/lib/languages';
import { formatDate } from '@/lib/utils';
import { ROUTES } from '@/lib/routes';
import type { CreatorRow } from '@/lib/data/admin';
import styles from './admin.module.css';

export default function CreatorQueue({ rows }: { rows: CreatorRow[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const visible = rows.filter((c) => c.status === 'applied' || c.status === 'in_review');

  const review = (id: string, status: 'in_review' | 'approved' | 'rejected') => {
    setError('');
    startTransition(async () => {
      const result = await reviewCreator(id, status);
      if (!result.ok) setError(result.message);
    });
  };

  // Approving or rejecting emails the creator, so both ask first.
  const ask = (c: CreatorRow, status: 'approved' | 'rejected') =>
    confirm(
      status === 'approved'
        ? {
            title: `Approve ${c.full_name}?`,
            message: `${c.full_name} is emailed that they're on the roster, and can see and apply to briefs in Find work.`,
            confirmLabel: 'Approve and email them',
          }
        : {
            title: `Reject ${c.full_name}?`,
            message: `${c.full_name} is emailed that their application wasn't accepted.`,
            confirmLabel: 'Reject and email them',
            danger: true,
          },
      () => review(c.id, status)
    );

  const columns: Column<CreatorRow>[] = [
    { header: 'Creator', cell: (c) => <span className={styles.name}>{c.full_name}</span> },
    { header: 'Category', cell: (c) => c.categories.map((cat) => cat.label).join(', ') || 'None' },
    { header: 'Submitted', cell: (c) => formatDate(c.created_at) },
    {
      header: 'Sample links',
      cell: (c) => `${c.sample_links.length} link${c.sample_links.length === 1 ? '' : 's'}`,
    },
    { header: 'Status', cell: (c) => <StatusPill status={c.status} /> },
    {
      header: 'Action',
      cell: (c) => (
        <div className={styles.actions} onClick={(e) => e.stopPropagation()}>
          <Button variant="secondary" size="small" disabled={isPending} onClick={() => ask(c, 'approved')}>
            Approve
          </Button>
          <Button variant="danger" size="small" disabled={isPending} onClick={() => ask(c, 'rejected')}>
            Reject
          </Button>
          <Button variant="ghost" size="small" href={`${ROUTES.admin.creators}/${c.id}/edit`}>
            Edit
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      {error && <p className={styles.queueError}>{error}</p>}
      {confirmDialog}

      <DataTable
        columns={columns}
        rows={visible}
        expandedId={expandedId}
        onToggleExpand={(id) => setExpandedId(expandedId === id ? null : id)}
        emptyLabel="Nothing here."
        renderExpanded={(c) => (
          <div className={styles.expandBody}>
            <div>
              <p className={styles.detailLabel}>Contact</p>
              <p className={styles.detailValue}>
                {[c.email, c.phone, c.city].filter(Boolean).join(' · ') || 'No contact details yet'}
              </p>
            </div>
            <div>
              <p className={styles.detailLabel}>Languages</p>
              <p className={styles.detailValue}>{c.languages.map(languageLabel).join(', ') || 'None'}</p>
            </div>
            <div>
              <p className={styles.detailLabel}>Content styles</p>
              <p className={styles.detailValue}>{c.content_styles.join(', ') || 'None'}</p>
            </div>
            <div>
              <p className={styles.detailLabel}>Social profiles</p>
              <p className={styles.detailValue}>
                <SocialHandleList profiles={c.social_profiles} sampleLinks={c.sample_links} />
              </p>
            </div>
            <div>
              <p className={styles.detailLabel}>Sample links</p>
              <p className={styles.detailValue}>{c.sample_links.join(' · ') || 'None'}</p>
            </div>
          </div>
        )}
      />
    </div>
  );
}
