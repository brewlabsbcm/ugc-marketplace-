import type { ReactNode } from 'react';
import DashboardShell, { type NavEntry } from '@/components/shared/DashboardShell';
import AdminSearch from '@/components/admin/AdminSearch';
import { adminSignOut } from '@/app/actions/admin-auth';
import { requireAdmin } from '@/lib/admin/guard';
import { ROLE_LABEL } from '@/lib/admin/staff';
import { ROUTES } from '@/lib/routes';

/**
 * The admin frame, drawn once for every admin page. A brief's own page
 * lives under /admin/brands/[id]/briefs/[briefId], so Briefs (not Brands)
 * is highlighted there. Inbox is everything waiting on BCN.
 */
export default async function AdminPortalLayout({ children }: { children: ReactNode }) {
  const session = await requireAdmin();

  // Brand -> campaign -> briefs (DECISIONS.md 2026-11-14): briefs live inside
  // campaigns, so a brief's page highlights Campaigns. "Inbox" is "To do":
  // everything waiting on BCN.
  const nav: NavEntry[] = [
    { label: 'Home', href: ROUTES.admin.dashboard, icon: 'dashboard' },
    { label: 'To do', href: ROUTES.admin.inbox, icon: 'inbox' },
    {
      label: 'Campaigns',
      href: ROUTES.admin.campaigns,
      icon: 'brief',
      under: [ROUTES.admin.campaigns, ROUTES.admin.briefs, ROUTES.admin.videos],
      within: ['/briefs/'],
      children: [
        { label: 'Live', href: ROUTES.admin.campaigns },
        { label: 'Requested by brands', href: `${ROUTES.admin.campaigns}?tab=requested` },
        { label: 'Completed', href: `${ROUTES.admin.campaigns}?tab=completed` },
        { label: 'Approved work', href: ROUTES.admin.videos },
      ],
    },
    {
      label: 'Creators',
      href: ROUTES.admin.creators,
      icon: 'users',
      under: [ROUTES.admin.creators],
      children: [
        { label: 'Applications', href: ROUTES.admin.creators },
        { label: 'All creators', href: `${ROUTES.admin.creators}?tab=all` },
      ],
    },
    {
      label: 'Brands',
      href: ROUTES.admin.brands,
      icon: 'store',
      under: [ROUTES.admin.brands, ROUTES.admin.leads],
      except: ['/briefs/'],
      children: [
        { label: 'All brands', href: ROUTES.admin.brands },
        { label: 'Leads', href: ROUTES.admin.leads },
      ],
    },
    {
      label: 'Payments',
      href: ROUTES.admin.payments,
      icon: 'earnings',
      under: [ROUTES.admin.payments],
      children: [
        { label: 'To pay', href: ROUTES.admin.payments },
        { label: 'Sent back', href: `${ROUTES.admin.payments}?tab=returned` },
        { label: 'Paid', href: `${ROUTES.admin.payments}?tab=paid` },
        { label: 'Reports', href: `${ROUTES.admin.payments}?tab=reports` },
      ],
    },
    {
      label: 'Settings',
      href: ROUTES.admin.settings,
      icon: 'settings',
      under: [ROUTES.admin.settings],
      children: [
        { label: 'Account', href: ROUTES.admin.settings },
        ...(session.role === 'owner' ? [{ label: 'Team and roles', href: ROUTES.admin.team }] : []),
        { label: 'Lists', href: ROUTES.admin.lists },
        ...(session.role === 'owner' ? [{ label: 'System health', href: ROUTES.admin.health }] : []),
      ],
    },
  ];

  return (
    <DashboardShell
      portalLabel="Admin"
      navItems={nav}
      navExtra={<AdminSearch />}
      sessionName={session.name}
      sessionRole={`${ROLE_LABEL[session.role]} · ${session.email}`}
      onLogout={adminSignOut}
    >
      {children}
    </DashboardShell>
  );
}
