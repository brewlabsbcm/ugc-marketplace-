import type { ReactNode } from 'react';
import DashboardShell, { type NavEntry } from '@/components/shared/DashboardShell';
import { adminSignOut } from '@/app/actions/admin-auth';
import { ROUTES } from '@/lib/routes';
import AdminSearch from './AdminSearch';

/**
 * Flat, one click each. Brands and Briefs are separate items, each with its
 * own tabs on the page (SectionTabs): Brands → Active, Leads; Briefs →
 * Requests, Active. A brief's own page lives under /admin/brands/[id]/
 * briefs/[briefId], so Briefs (not Brands) is highlighted there.
 * "Inbox" is everything waiting on BCN across every brief
 * (lib/data/inbox.ts), applicants included.
 */
const NAV: NavEntry[] = [
  { label: 'Dashboard', href: ROUTES.admin.dashboard },
  { label: 'Creators', href: ROUTES.admin.creators, under: [ROUTES.admin.creators] },
  { label: 'Brands', href: ROUTES.admin.brands, under: [ROUTES.admin.brands, ROUTES.admin.leads], except: ['/briefs/'] },
  { label: 'Briefs', href: ROUTES.admin.briefs, under: [ROUTES.admin.briefs], within: ['/briefs/'] },
  { label: 'Inbox', href: ROUTES.admin.inbox },
  { label: 'Settings', href: ROUTES.admin.settings, under: [ROUTES.admin.settings] },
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
      navExtra={<AdminSearch />}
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
