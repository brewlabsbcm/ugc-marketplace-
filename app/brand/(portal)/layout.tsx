import type { ReactNode } from 'react';
import DashboardShell, { type NavItem } from '@/components/shared/DashboardShell';
import { signOut } from '@/app/actions/auth';
import { requireBrand } from '@/lib/auth/current';
import { getBrandApprovals } from '@/lib/data/approvals';
import { ROUTES } from '@/lib/routes';

/** The brand portal's frame. Approvals shows how many are waiting: the one
 *  thing a brand must act on, visible from anywhere. */
export default async function BrandPortalLayout({ children }: { children: ReactNode }) {
  const brand = await requireBrand();
  const waiting = (await getBrandApprovals().catch(() => [])).filter((a) => a.status === 'pending').length;

  const nav: NavItem[] = [
    { label: 'Campaigns', href: ROUTES.brand.campaigns, icon: 'brief', under: ['/brand/campaigns', '/brand/briefs', '/brand/dashboard'] },
    { label: 'Videos', href: ROUTES.brand.videos, icon: 'video' },
    { label: 'Approvals', href: ROUTES.brand.approvals, icon: 'approvals', badge: waiting },
    { label: 'Settings', href: ROUTES.brand.settings, icon: 'settings' },
  ];

  return (
    <DashboardShell
      portalLabel="Brand"
      navItems={nav}
      tabs={nav}
      sessionName={brand.name}
      sessionEmail={brand.contact_email ?? undefined}
      onLogout={signOut}
      glass
    >
      {children}
    </DashboardShell>
  );
}
