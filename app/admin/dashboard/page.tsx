import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import AdminDashboard from '@/components/admin/AdminDashboard';
import { getAdminSession } from '@/lib/admin/guard';
import { getCreatorQueue } from '@/lib/data/admin';
import { getActionRequiredItems, getAllBriefs } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Dashboard · blackcoffee. UGC' };

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [creators, actionItems, briefs] = await Promise.all([
    getCreatorQueue(),
    getActionRequiredItems(),
    getAllBriefs(),
  ]);

  const pendingApplications = creators.filter((c) => c.status === 'applied' || c.status === 'in_review').length;
  const liveBriefCount = briefs.filter((b) => b.shared_at).length;

  return (
    <AdminShell pageTitle="Dashboard" pageSub="What's happening right now." sessionEmail={session.email}>
      <AdminDashboard
        pendingApplications={pendingApplications}
        liveBriefCount={liveBriefCount}
        totalBriefCount={briefs.length}
        actionItems={actionItems}
      />
    </AdminShell>
  );
}
