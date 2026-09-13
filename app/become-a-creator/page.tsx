import { redirect } from 'next/navigation';
import { ROUTES } from '@/lib/routes';

export default function BecomeACreatorPage() {
  redirect(ROUTES.becomeCreatorApply);
}
