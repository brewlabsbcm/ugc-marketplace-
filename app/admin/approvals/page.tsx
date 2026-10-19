import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import AdminApprovalsList from '@/components/admin/AdminApprovalsList';
import { getAdminSession } from '@/lib/admin/guard';
import { getAllPendingApplications } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Approvals · blackcoffee. UGC' };

export default async function AdminApprovalsPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const applications = await getAllPendingApplications();

  return (
    <AdminShell
      pageTitle="Approvals"
      pageSub="Every creator's application to an open brief, across every brand."
      sessionEmail={session.email}
    >
      <AdminApprovalsList applications={applications} />
    </AdminShell>
  );
}
