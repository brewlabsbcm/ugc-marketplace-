'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import DataTable from '@/components/shared/DataTable';
import FormField from '@/components/shared/FormField';
import SidePanel from '@/components/shared/SidePanel';
import StatusPill from '@/components/shared/StatusPill';
import { useConfirm } from '@/components/shared/useConfirm';
import { addStaffMember, resendStaffInvite, updateStaffMember } from '@/app/actions/staff';
import { PERMISSIONS, ROLE_LABEL, ROLES, type AdminRole } from '@/lib/admin/roles';
import type { StaffListEntry } from '@/lib/data/staff';
import { formatDate } from '@/lib/utils';
import { toast } from '@/lib/toast';
import styles from './admin.module.css';

const STATUS = {
  active: { tone: 'success', label: 'Active' },
  invited: { tone: 'warning', label: 'Invited' },
  deactivated: { tone: 'neutral', label: 'Removed' },
} as const;

/** Everyone with admin access and their role, then what each role can do. */
export default function TeamList({ staff, ready, me }: { staff: StaffListEntry[]; ready: boolean; me: string }) {
  const router = useRouter();
  const [confirm, confirmDialog] = useConfirm();
  const [isPending, startTransition] = useTransition();
  const [adding, setAdding] = useState(false);

  const run = (action: () => Promise<{ ok: boolean; message: string }>) =>
    startTransition(async () => {
      const result = await toast.action(action);
      if (result?.ok) router.refresh();
    });

  const changeRole = (s: StaffListEntry, role: AdminRole) =>
    confirm(
      {
        title: `Make ${s.name} ${role === 'owner' ? 'an owner' : 'a team member'}?`,
        message: role === 'owner' ? 'They can see creators’ PAN and bank details, and add or remove admins.' : 'They can no longer see creators’ PAN and bank details or manage admins.',
        confirmLabel: 'Change role',
      },
      () => run(() => updateStaffMember(s.id!, { role }))
    );

  return (
    <>
      {confirmDialog}
      <div className={styles.sectionHead}>
        <p className={`${styles.cardTitle} u-mb-0`}>Admins</p>
        {ready && (
          <Button size="small" onClick={() => setAdding(true)}>
            Add admin
          </Button>
        )}
      </div>

      <DataTable<StaffListEntry & { id: string }>
        caption="People with admin access"
        rows={staff.map((s) => ({ ...s, id: s.id ?? s.email }))}
        columns={[
          {
            header: 'Name',
            cell: (s) => (
              <>
                <span className={styles.name}>{s.name}</span>
                <span className={styles.sheetSub}>{s.email}</span>
              </>
            ),
          },
          {
            header: 'Role',
            cell: (s) =>
              s.builtIn || s.email === me || s.status === 'deactivated' ? (
                ROLE_LABEL[s.role]
              ) : (
                <select className={styles.filterSelect} value={s.role} disabled={isPending} onChange={(e) => changeRole(s, e.target.value as AdminRole)} aria-label={`${s.name}'s role`}>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
              ),
          },
          { header: 'Status', cell: (s) => <StatusPill status={s.status} tone={STATUS[s.status].tone} label={STATUS[s.status].label} /> },
          { header: 'Last signed in', cell: (s) => (s.lastSignInAt ? formatDate(s.lastSignInAt) : s.builtIn ? 'Not recorded' : 'Never') },
          {
            header: 'Actions',
            cell: (s) =>
              s.builtIn || s.email === me ? null : (
                <span className={styles.ctaGroup}>
                  {s.status !== 'deactivated' && (
                    <Button
                      variant="ghost"
                      size="small"
                      disabled={isPending}
                      onClick={() =>
                        confirm({ title: `Email ${s.name} a new link?`, message: 'They use it to set their password.', confirmLabel: 'Send link' }, () => run(() => resendStaffInvite(s.id)))
                      }
                    >
                      {s.status === 'invited' ? 'Resend invite' : 'Reset password'}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="small"
                    disabled={isPending}
                    onClick={() =>
                      s.status === 'deactivated'
                        ? confirm({ title: `Give ${s.name} access again?`, message: `They sign in with their old password, as ${ROLE_LABEL[s.role]}.`, confirmLabel: 'Give access' }, () => run(() => updateStaffMember(s.id, { active: true })))
                        : confirm({ title: `Remove ${s.name}?`, message: 'They are signed out and can’t sign in again.', confirmLabel: 'Remove', danger: true }, () => run(() => updateStaffMember(s.id, { active: false })))
                    }
                  >
                    {s.status === 'deactivated' ? 'Give access' : 'Remove'}
                  </Button>
                </span>
              ),
          },
        ]}
      />
      {!ready && <p className={styles.queueError}>Adding people needs migration 0047. Apply it in the Supabase SQL Editor first.</p>}

      <p className={`${styles.cardTitle} u-mt-5`}>Roles</p>
      <DataTable
        caption="What each role can do"
        rows={PERMISSIONS.map((p) => ({ id: p.label, ...p }))}
        columns={[
          { header: 'Can', cell: (p) => p.label },
          ...ROLES.map((r) => ({ header: ROLE_LABEL[r], cell: (p: (typeof PERMISSIONS)[number]) => (p.roles.includes(r) ? 'Yes' : <span className={styles.muted}>No</span>) })),
        ]}
      />

      {adding && <AddAdmin onClose={() => setAdding(false)} />}
    </>
  );
}

function AddAdmin({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('team');
  const [error, setError] = useState('');

  const add = () => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => addStaffMember({ name, email, role }));
      if (!result) return;
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onClose();
      router.refresh();
    });
  };

  return (
    <SidePanel
      open
      onClose={onClose}
      backLabel="Back to team"
      title={<p className={`${styles.cardTitle} u-mb-0`}>Add admin</p>}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={add} disabled={isPending || name.trim().length < 2 || !email.includes('@')}>
            {isPending ? 'Sending' : 'Send invite'}
          </Button>
        </>
      }
    >
      <div className={styles.stack}>
        <FormField label="Name" required value={name} onChange={(e) => setName(e.target.value)} disabled={isPending} />
        <FormField label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={isPending} />
        <label className={styles.detailLabel}>
          Role
          <select className={`${styles.filterSelect} u-block u-mt-2`} value={role} onChange={(e) => setRole(e.target.value as AdminRole)} disabled={isPending}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
        </label>
        <ul className={styles.muted}>
          {PERMISSIONS.filter((p) => p.roles.includes(role)).map((p) => (
            <li key={p.label}>{p.label}</li>
          ))}
        </ul>
        {error && <p className={styles.queueError}>{error}</p>}
      </div>
    </SidePanel>
  );
}
