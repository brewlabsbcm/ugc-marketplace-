'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import FormField from '@/components/shared/FormField';
import Button from '@/components/shared/Button';
import { createBrief, updateBrief, sendBrief, type BriefFormInput } from '@/app/actions/brief';
import type { CreatorRow } from '@/lib/data/admin';
import type { Category, BriefStatus } from '@/lib/types';
import { ROUTES } from '@/lib/routes';
import styles from './admin.module.css';

export default function BriefForm({
  mode,
  briefId,
  initialValues,
  status,
  sentAt,
  approvedCreators,
  categories,
}: {
  mode: 'create' | 'edit';
  briefId?: string;
  initialValues?: { title: string; clientName: string; clientEmail: string; message: string; creatorIds: string[] };
  status?: BriefStatus;
  sentAt?: string | null;
  approvedCreators: CreatorRow[];
  categories: Category[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialValues?.title ?? '');
  const [clientName, setClientName] = useState(initialValues?.clientName ?? '');
  const [clientEmail, setClientEmail] = useState(initialValues?.clientEmail ?? '');
  const [message, setMessage] = useState(initialValues?.message ?? '');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set(initialValues?.creatorIds ?? []));
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSaving, startSaving] = useTransition();
  const [isSending, startSending] = useTransition();

  const visibleCreators = useMemo(
    () =>
      categoryFilter === 'all'
        ? approvedCreators
        : approvedCreators.filter((c) => c.categories.some((cat) => cat.id === categoryFilter)),
    [approvedCreators, categoryFilter]
  );

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const save = () => {
    setError('');
    setNotice('');
    const input: BriefFormInput = { title, clientName, clientEmail, message, creatorIds: Array.from(selectedIds) };

    startSaving(async () => {
      if (mode === 'create') {
        const result = await createBrief(input);
        if (!result.ok) setError(result.message);
        else if (result.briefId) router.push(`${ROUTES.admin.briefs}/${result.briefId}`);
        return;
      }

      const result = await updateBrief(briefId!, input);
      if (!result.ok) setError(result.message);
      else setNotice(result.message);
    });
  };

  const send = () => {
    if (!briefId) return;
    setError('');
    setNotice('');
    startSending(async () => {
      const result = await sendBrief(briefId);
      if (!result.ok) setError(result.message);
      else {
        setNotice(result.message);
        router.refresh();
      }
    });
  };

  const isPending = isSaving || isSending;

  return (
    <div>
      {status === 'sent' && sentAt && (
        <p className={styles.authNoteOk}>Sent {new Date(sentAt).toLocaleString('en-IN')}.</p>
      )}
      {error && <p className={styles.queueError}>{error}</p>}
      {notice && !error && <p className={styles.authNoteOk}>{notice}</p>}

      <div className={styles.expandBody} style={{ marginBottom: '1.4rem' }}>
        <FormField label="Brief title" value={title} onChange={(e) => setTitle(e.target.value)} disabled={isPending} />
        <FormField
          label="Client name"
          value={clientName}
          onChange={(e) => setClientName(e.target.value)}
          disabled={isPending}
        />
        <FormField
          label="Client email"
          type="email"
          value={clientEmail}
          onChange={(e) => setClientEmail(e.target.value)}
          disabled={isPending}
        />
      </div>

      <label className={styles.filterLabel} htmlFor="brief-message">
        Message
      </label>
      <textarea
        id="brief-message"
        className={styles.textarea}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        disabled={isPending}
        rows={5}
        placeholder="A line or two of context for the client — what this shortlist is for."
      />

      <div className={styles.sectionHead} style={{ marginTop: '1.6rem' }}>
        <p className={styles.sectionTitle}>Shortlist ({selectedIds.size} selected)</p>
        <select
          className={styles.filterSelect}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.pickerList}>
        {visibleCreators.length === 0 && <p className={styles.muted}>No approved creators in this category.</p>}
        {visibleCreators.map((c) => (
          <label key={c.id} className={styles.pickerRow}>
            <input type="checkbox" checked={selectedIds.has(c.id)} onChange={() => toggle(c.id)} />
            <span className={styles.name}>{c.full_name}</span>
            <span className={styles.muted}>{c.categories.map((cat) => cat.label).join(', ') || 'None'}</span>
          </label>
        ))}
      </div>

      <div className={styles.actions} style={{ marginTop: '1.6rem' }}>
        <Button variant="secondary" disabled={isPending} onClick={save}>
          {mode === 'create' ? 'Save as draft' : 'Save changes'}
        </Button>
        {mode === 'edit' && (
          <Button variant="primary" disabled={isPending} onClick={send}>
            {isSending ? 'Sending' : status === 'sent' ? 'Send again' : 'Send'}
          </Button>
        )}
        {mode === 'edit' && (
          <Button variant="ghost" href={ROUTES.admin.briefs}>
            Back to briefs
          </Button>
        )}
      </div>
    </div>
  );
}
