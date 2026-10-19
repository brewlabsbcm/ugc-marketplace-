import type { ReactNode } from 'react';
import DashboardShell, { type NavEntry } from '@/components/shared/DashboardShell';
import { adminSignOut } from '@/app/actions/admin-auth';
import { ROUTES } from '@/lib/routes';

/**
 * Dashboard first, then two clearly separate concerns: reviewing who gets
 * on the roster at all (Creators) vs. running a live campaign with people
 * already on it (Campaigns), then a cross-brief "what needs me right now"
 * queue and Settings, both top-level. See the 2026-09-09 entries in
 * DECISIONS.md. "All Creators" replaces separate Approved/Rejected pages
 * with one filterable list; "Action Required" is the MOU/shipping/payment
 * queue, unrelated to Campaigns' own "Approvals" — that one is specifically
 * every creator's self-serve application to an open brief (migration
 * 0025), reviewed across every brief in one place instead of having to
 * open each brief individually.
 */
const NAV: NavEntry[] = [
  { label: 'Dashboard', href: ROUTES.admin.dashboard },
  {
    label: 'Creators',
    items: [
      { label: 'Applications', href: ROUTES.admin.creators },
      { label: 'All Creators', href: ROUTES.admin.allCreators },
    ],
  },
  {
    label: 'Campaigns',
    items: [
      { label: 'Brands', href: ROUTES.admin.brands },
      { label: 'Briefs', href: ROUTES.admin.briefs },
      { label: 'Approvals', href: ROUTES.admin.approvals },
    ],
  },
  { label: 'Action Required', href: ROUTES.admin.actionRequired },
  { label: 'Settings', href: ROUTES.admin.settings },
];

export default function AdminShell({
  pageTitle,
  pageSub,
  sessionEmail,
  children,
}: {
  pageTitle: string;
  pageSub?: string;
  sessionEmail?: string;
  children: ReactNode;
}) {
  return (
    <DashboardShell
      portalLabel="Admin"
      navItems={NAV}
      sessionName="BCN"
      sessionEmail={sessionEmail ?? ''}
      onLogout={adminSignOut}
      pageTitle={pageTitle}
      pageSub={pageSub}
    >
      {children}
    </DashboardShell>
  );
}
