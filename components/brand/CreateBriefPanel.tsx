'use client';

import { useRouter } from 'next/navigation';
import CreateBriefForm from './CreateBriefForm';
import { ROUTES } from '@/lib/routes';

/** Thin page-level wrapper around CreateBriefForm — on this dedicated
 *  screen, cancel/submit both mean "go back to Creator Status" rather than
 *  collapsing an inline toggle the way the old dashboard version did. */
export default function CreateBriefPanel() {
  const router = useRouter();

  return <CreateBriefForm onCancel={() => router.push(ROUTES.brand.dashboard)} onSubmitted={() => router.push(ROUTES.brand.dashboard)} />;
}
