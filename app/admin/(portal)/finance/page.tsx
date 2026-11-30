import { redirect } from 'next/navigation';
import { ROUTES } from '@/lib/routes';

/** The old payments page, kept only so saved links still work. */
export default function FinancePage() {
  redirect(ROUTES.admin.payments);
}
