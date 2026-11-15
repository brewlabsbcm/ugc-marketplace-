'use client';

import Link from 'next/link';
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
import { toast } from '@/lib/toast';

export default function CreatorQueue({ rows }: { rows: CreatorRow[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const visible = rows.filter((c) => c.status === 'applied' || c.status === 'in_review');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const chosen = visible.filter((c) => selected.has(c.id));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Several at once: one confirm, then each in turn, one toast at the end.
  const reviewMany = (status: 'approved' | 'rejected') =>
    confirm(
      status === 'approved'
        ? {
            title: `Approve ${chosen.length} creator${chosen.length === 1 ? '' : 's'}?`,
            message: 'Each is emailed a link to set their password and open their portal.',
            confirmLabel: `Approve ${chosen.length}`,
          }
        : {
            title: `Reject ${chosen.length} application${chosen.length === 1 ? '' : 's'}?`,
            message: 'They aren’t emailed. Their login is turned off.',
            confirmLabel: `Reject ${chosen.length}`,
            danger: true,
          },
      () =>
        startTransition(async () => {
          let done = 0;
          const failed: string[] = [];
          for (const c of chosen) {
            try {
              const result = await reviewCreator(c.id, status);
              if (result.ok) done += 1;
              else failed.push(c.full_name);
            } catch {
              failed.push(c.full_name);
            }
          }
          setSelected(new Set());
          if (failed.length === 0) toast.success(`${status === 'approved' ? 'Approved' : 'Rejected'} ${done}`);
          else toast.warning(`${done} done, ${failed.length} didn’t go through`, failed.slice(0, 3).join(', '));
        })
    );

  const review = (id: string, status: 'in_review' | 'approved' | 'rejected') => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => reviewCreator(id, status));
      if (!result) return;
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
            message: `${c.full_name} isn’t emailed. Their login is turned off; you can approve them later.`,
            confirmLabel: 'Reject',
            danger: true,
          },
      () => review(c.id, status)
    );

  const columns: Column<CreatorRow>[] = [
    {
      header: 'Select',
      cell: (c) => (
        <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c.id)} aria-label={`Select ${c.full_name}`} />
      ),
    },
    {
      header: 'Creator',
      cell: (c) => (
        <Link href={`${ROUTES.admin.creators}/${c.id}`} className={styles.name}>
          {c.full_name}
        </Link>
      ),
    },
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
        <div className={styles.actions}>
          <Button variant="secondary" size="small" disabled={isPending} onClick={() => ask(c, 'approved')}>
            Approve
          </Button>
          <Button variant="danger" size="small" disabled={isPending} onClick={() => ask(c, 'rejected')}>
            Reject
          </Button>
          <Button variant="ghost" size="small" href={`${ROUTES.admin.creators}/${c.id}`}>
            Profile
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
      {chosen.length > 0 && (
        <div className={styles.bulkBar} role="region" aria-label="Selected applicants">
          <span>{chosen.length} selected</span>
          <Button size="small" disabled={isPending} onClick={() => reviewMany('approved')}>
            Approve {chosen.length}
          </Button>
          <Button size="small" variant="ghost" disabled={isPending} onClick={() => reviewMany('rejected')}>
            Reject {chosen.length}
          </Button>
          <Button size="small" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      )}

      <DataTable
        columns={columns}
        rows={visible}
        expandedId={expandedId}
        onToggleExpand={(id) => setExpandedId(expandedId === id ? null : id)}
        emptyLabel="No applications waiting. New applicants show up here as soon as they apply."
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
