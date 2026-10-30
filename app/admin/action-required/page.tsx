import { redirect } from 'next/navigation';
import { ROUTES } from '@/lib/routes';

/** Action Required became the Inbox (lib/data/inbox.ts); old links land there. */
export default function ActionRequiredRedirect() {
  redirect(ROUTES.admin.inbox);
}
