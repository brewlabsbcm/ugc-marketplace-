import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefForm from '@/components/admin/BriefForm';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { getCategories } from '@/lib/data/options';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'New brief · blackcoffee. UGC' };

export default async function NewBriefPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [rows, categories] = await Promise.all([getCreatorQueue(), getCategories()]);
  const approvedCreators = rows.filter((c) => c.status === 'approved');

  return (
    <AdminShell
      pageTitle="New brief"
      pageSub="Pick a shortlist and save a draft. You can edit and send it after."
      sessionEmail={session.email}
    >
      <BriefForm mode="create" approvedCreators={approvedCreators} categories={categories} />
    </AdminShell>
  );
}
