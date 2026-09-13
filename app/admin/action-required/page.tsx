import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import ActionRequiredQueue from '@/components/admin/ActionRequiredQueue';
import { getAdminSession } from '@/lib/admin/guard';
import { getActionRequiredItems } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Action required · blackcoffee. UGC' };

export default async function AdminActionRequiredPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const items = await getActionRequiredItems();

  return (
    <AdminShell
      pageTitle="Action required"
      pageSub="Everything on your desk right now, across every brief."
      sessionEmail={session.email}
    >
      <ActionRequiredQueue items={items} />
    </AdminShell>
  );
}
