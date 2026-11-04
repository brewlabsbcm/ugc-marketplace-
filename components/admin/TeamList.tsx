'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import FormField from '@/components/shared/FormField';
import StatusPill from '@/components/shared/StatusPill';
import { useConfirm } from '@/components/shared/useConfirm';
import { addStaffMember, resendStaffInvite, updateStaffMember } from '@/app/actions/staff';
import type { StaffListEntry } from '@/lib/data/staff';
import { formatDate } from '@/lib/utils';
import styles from './admin.module.css';

const ROLE = { owner: 'Owner', team: 'Internal team' } as const;
const STATUS = {
  active: { tone: 'success', label: 'Active' },
  invited: { tone: 'warning', label: 'Invited' },
  deactivated: { tone: 'neutral', label: 'Deactivated' },
} as const;

/**
 * Who has admin access (owners only see this). Owners have everything; the
 * internal team can't see creators' payment details, System health or this
 * list. Adding someone emails them a link to set a password.
 */
export default function TeamList({ staff, ready, me }: { staff: StaffListEntry[]; ready: boolean; me: string }) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [isPending, startTransition] = useTransition();
  const [note, setNote] = useState<{ ok: boolean; message: string } | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'owner' | 'team'>('team');

  const run = (action: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const result = await action();
      setNote(result);
      if (result.ok) router.refresh();
    });

  const add = () =>
    confirm(
      {
        title: `Give ${name || 'them'} admin access?`,
        message: `${email} gets an email to set a password, then can sign in as ${ROLE[role]}.${
          role === 'owner' ? ' Owners see everything, including payment details and System health.' : ''
        }`,
        confirmLabel: 'Add and send invite',
      },
      () =>
        run(async () => {
          const result = await addStaffMember({ name, email, role });
          if (result.ok) {
            setName('');
            setEmail('');
          }
          return result;
        })
    );

  return (
    <div className={styles.card}>
      {confirmDialog}
      <p className={styles.cardTitle}>Team</p>
      <p className={styles.muted}>
        Owners see everything. The internal team sees everything except creators&rsquo; payment details, System health and
        this list.
      </p>

      <div className={styles.historyTable} style={{ marginTop: '1rem' }}>
        {staff.map((s) => (
          <div key={s.email} className={styles.historyRow}>
            <span className={styles.inboxMain}>
              <span className={styles.name}>{s.name}</span>
              <span className={styles.muted}>{s.email}</span>
            </span>
            <StatusPill status={s.status} tone={STATUS[s.status].tone} label={STATUS[s.status].label} />
            <span className={styles.muted}>
              {ROLE[s.role]}
              {s.builtIn && ' (built in)'}
              {s.lastSignInAt && ` · last in ${formatDate(s.lastSignInAt)}`}
            </span>
            <span className={styles.ctaGroup}>
              {s.id && s.email !== me && (
                <>
                  {s.status !== 'deactivated' && (
                    <Button
                      variant="ghost"
                      size="small"
                      disabled={isPending}
                      onClick={() =>
                        confirm(
                          {
                            title: `Send ${s.name} a new link?`,
                            message: `They get an email with a fresh link to set their password. Any older link stops working once they use one.`,
                            confirmLabel: 'Send link',
                          },
                          () => run(() => resendStaffInvite(s.id!))
                        )
                      }
                    >
                      {s.status === 'invited' ? 'Resend invite' : 'Reset password'}
                    </Button>
                  )}
                  {s.status !== 'deactivated' && (
                    <Button
                      variant="ghost"
                      size="small"
                      disabled={isPending}
                      onClick={() => {
                        const next = s.role === 'owner' ? 'team' : 'owner';
                        confirm(
                          {
                            title: `Make ${s.name} ${ROLE[next]}?`,
                            message:
                              next === 'owner'
                                ? 'They will see everything, including payment details and System health, and can manage the team.'
                                : 'They will no longer see payment details, System health or the team list.',
                            confirmLabel: `Make ${ROLE[next]}`,
                          },
                          () => run(() => updateStaffMember(s.id!, { role: next }))
                        );
                      }}
                    >
                      Make {s.role === 'owner' ? 'internal team' : 'owner'}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="small"
                    disabled={isPending}
                    onClick={() =>
                      confirm(
                        s.status === 'deactivated'
                          ? {
                              title: `Reactivate ${s.name}?`,
                              message: 'They can sign in again with their password.',
                              confirmLabel: 'Reactivate',
                            }
                          : {
                              title: `Deactivate ${s.name}?`,
                              message: 'They lose admin access straight away, even if signed in now. You can reactivate them later.',
                              confirmLabel: 'Deactivate',
                              danger: true,
                            },
                        () => run(() => updateStaffMember(s.id!, { active: s.status === 'deactivated' }))
                      )
                    }
                  >
                    {s.status === 'deactivated' ? 'Reactivate' : 'Deactivate'}
                  </Button>
                </>
              )}
            </span>
          </div>
        ))}
      </div>

      {ready ? (
        <form
          style={{ display: 'grid', gap: '0.75rem', marginTop: '1.5rem', maxWidth: '28rem' }}
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <p className={styles.detailLabel}>Add someone</p>
          <FormField label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <FormField label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <label className={styles.detailLabel}>
            Access
            <select
              className={styles.filterSelect}
              value={role}
              onChange={(e) => setRole(e.target.value as 'owner' | 'team')}
              style={{ display: 'block', marginTop: '0.4rem' }}
            >
              <option value="team">Internal team</option>
              <option value="owner">Owner (everything)</option>
            </select>
          </label>
          <span>
            <Button type="submit" variant="primary" size="small" disabled={isPending}>
              Add and send invite
            </Button>
          </span>
        </form>
      ) : (
        <p className={styles.queueError} style={{ marginTop: '1rem' }}>
          Adding people needs migration 0047. Apply it in the Supabase SQL Editor first.
        </p>
      )}
      {note && <p className={note.ok ? styles.muted : styles.queueError}>{note.message}</p>}
    </div>
  );
}
