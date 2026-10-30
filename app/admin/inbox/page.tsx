import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import InboxList from '@/components/admin/InboxList';
import { getAdminSession } from '@/lib/admin/guard';
import { getInboxItems } from '@/lib/data/inbox';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Inbox · blackcoffee. UGC' };

export default async function AdminInboxPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const items = await getInboxItems();

  return (
    <AdminShell
      pageTitle="Inbox"
      pageSub="Everything waiting on BCN, across every brand and brief. Overdue first."
      sessionEmail={session.email}
    >
      <InboxList items={items} />
    </AdminShell>
  );
}
