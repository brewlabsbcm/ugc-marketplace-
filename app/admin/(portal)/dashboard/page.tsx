import { redirect } from 'next/navigation';
import { ROUTES } from '@/lib/routes';

/** There is no Admin Home: To-do is the first screen. Old links land there. */
export default function AdminDashboardRedirect() {
  redirect(ROUTES.admin.inbox);
}
