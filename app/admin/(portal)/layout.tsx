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

  const nav: NavEntry[] = [
    { label: 'Dashboard', href: ROUTES.admin.dashboard, icon: 'dashboard' },
    { label: 'Inbox', href: ROUTES.admin.inbox, icon: 'inbox' },
    { label: 'Creators', href: ROUTES.admin.creators, icon: 'users', under: [ROUTES.admin.creators] },
    { label: 'Brands', href: ROUTES.admin.brands, icon: 'store', under: [ROUTES.admin.brands, ROUTES.admin.leads], except: ['/briefs/'] },
    { label: 'Briefs', href: ROUTES.admin.briefs, icon: 'brief', under: [ROUTES.admin.briefs], within: ['/briefs/'] },
    { label: 'Payments', href: ROUTES.admin.finance, icon: 'earnings' },
    {
      label: 'Settings',
      href: ROUTES.admin.settings,
      icon: 'settings',
      under: [ROUTES.admin.settings],
      except: session.role === 'owner' ? [ROUTES.admin.health] : undefined,
    },
    ...(session.role === 'owner' ? [{ label: 'System health', href: ROUTES.admin.health, icon: 'health' as const }] : []),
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
