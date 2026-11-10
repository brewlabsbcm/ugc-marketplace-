import { redirect } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import BriefRequests from '@/components/admin/BriefRequests';
import SectionTabs from '@/components/admin/SectionTabs';
import { getAdminSession } from '@/lib/admin/guard';
import { getAllBriefs, getReturnedBriefs } from '@/lib/data/brief';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Brief requests · blackcoffee. UGC' };

/** Briefs → Requests: what brands have sent, before it becomes a campaign.
 *  Accepting one moves it to Active. */
export default async function AdminBriefRequestsPage() {
  const session = await getAdminSession();
  if (!session) redirect(ROUTES.admin.login);

  const [briefs, returned] = await Promise.all([getAllBriefs(), getReturnedBriefs()]);
  const pending = briefs.filter((b) => b.origin === 'brand' && b.review_status === 'pending');
  const declined = briefs.filter((b) => b.origin === 'brand' && b.review_status === 'declined');
  const active = briefs.filter((b) => b.review_status === 'approved').length;

  return (
    <AdminShell
      pageTitle="Briefs"
      pageSub="A brand's brief lands here first. Accept it to move it to Active, or send it back with your questions."
      sessionEmail={session.email}
    >
      <SectionTabs
        label="Briefs"
        tabs={[
          { label: 'Requests', href: ROUTES.admin.briefRequests, active: true, count: pending.length + returned.length, hot: pending.length > 0 },
          { label: 'Active', href: ROUTES.admin.briefs, active: false, count: active },
        ]}
      />
      <BriefRequests pending={pending} returned={returned} declined={declined} />
    </AdminShell>
  );
}
