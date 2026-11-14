'use client';

import PortalError from '@/components/shared/PortalError';
import { ROUTES } from '@/lib/routes';

export default function AdminPortalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PortalError error={error} reset={reset} home={{ href: ROUTES.admin.dashboard, label: 'Go to the dashboard' }} />;
}
