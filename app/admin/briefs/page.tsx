import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefList from '@/components/admin/BriefList';
import { getAdminSession } from '@/lib/admin/guard';
import { getBriefs } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Briefs · blackcoffee. UGC' };

export default async function AdminBriefsPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const briefs = await getBriefs();

  return (
    <AdminShell
      pageTitle="Client briefs"
      pageSub="Shortlist approved creators and email a pitch to a client."
      sessionEmail={session.email}
    >
      <BriefList briefs={briefs} />
    </AdminShell>
  );
}
