import AdminShell from '@/components/admin/AdminShell';
import InboxList from '@/components/admin/InboxList';
import { requireAdmin } from '@/lib/admin/guard';
import { getInboxItems } from '@/lib/data/inbox';

export const metadata = { title: 'Inbox · blackcoffee network' };

export default async function AdminInboxPage() {
  await requireAdmin();

  const items = await getInboxItems();

  return (
    <AdminShell
      pageTitle="Inbox"
      pageSub="Everything waiting on BCN, across every brand and brief. Overdue first."
    >
      <InboxList items={items} />
    </AdminShell>
  );
}
