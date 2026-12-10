import { redirect } from 'next/navigation';
import { can } from '@/lib/permissions';
import AdminShell from '@/components/admin/AdminShell';
import SettingsTabs from '@/components/admin/SettingsTabs';
import TeamList from '@/components/admin/TeamList';
import { requireAdmin } from '@/lib/admin/guard';
import { getStaffList } from '@/lib/data/staff';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Team and roles · blackcoffee network' };

/** Who can sign in to admin, as what, and what each role can do. Super Admins only. */
export default async function TeamPage() {
  const session = await requireAdmin();
  if (!can(session.role, 'staff.manage')) redirect(ROUTES.admin.settings);
  const { staff, ready } = await getStaffList();

  return (
    <AdminShell pageTitle="Settings">
      <SettingsTabs active="team" owner />
      <TeamList staff={staff} ready={ready} me={session.email} />
    </AdminShell>
  );
}
