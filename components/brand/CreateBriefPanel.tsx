'use client';

import { useRouter } from 'next/navigation';
import CreateBriefForm, { type BrandBriefDraft } from './CreateBriefForm';
import { ROUTES } from '@/lib/routes';

/** Thin page-level wrapper around CreateBriefForm for the New brief and
 *  Edit brief screens: cancel, save or send all go back to Briefs. */
export default function CreateBriefPanel({ existing }: { existing?: BrandBriefDraft }) {
  const router = useRouter();
  const back = () => {
    router.push(ROUTES.brand.dashboard);
    router.refresh();
  };
  return <CreateBriefForm existing={existing} onCancel={back} onDone={back} />;
}
