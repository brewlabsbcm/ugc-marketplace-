import AdminShell from '@/components/admin/AdminShell';
import InboxList from '@/components/admin/InboxList';
import { requireAdmin } from '@/lib/admin/guard';
import { getInboxItems } from '@/lib/data/inbox';

export const metadata = { title: 'To do · blackcoffee network' };

export default async function AdminInboxPage() {
  await requireAdmin();

  const items = await getInboxItems();

  return (
    <AdminShell
      pageTitle="To do"
      pageSub="Everything waiting on BCN: applications, leads, brand sign-ups, offers, briefs, videos and invoices. Overdue first."
    >
      <InboxList items={items} />
    </AdminShell>
  );
}
