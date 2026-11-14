'use client';

import PortalError from '@/components/shared/PortalError';
import { ROUTES } from '@/lib/routes';

export default function CreatorPortalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PortalError error={error} reset={reset} home={{ href: ROUTES.creator.dashboard, label: 'Go to your home page' }} />;
}
