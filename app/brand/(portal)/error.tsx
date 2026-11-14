'use client';

import PortalError from '@/components/shared/PortalError';
import { ROUTES } from '@/lib/routes';

export default function BrandPortalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <PortalError error={error} reset={reset} home={{ href: ROUTES.brand.home, label: 'Go to your home page' }} />;
}
