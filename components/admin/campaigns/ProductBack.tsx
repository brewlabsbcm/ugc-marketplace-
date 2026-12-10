'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { markDroppedProductReturned } from '@/app/actions/exceptions';
import { toast } from '@/lib/toast';

export default function ProductBack({ campaignId, creatorId, name }: { campaignId: string; creatorId: string; name: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy}
      onClick={() =>
        start(async () => {
          const r = await toast.action(() => markDroppedProductReturned(campaignId, creatorId));
          if (r?.ok) router.refresh();
        })
      }
    >
      {name.split(' ')[0]} sent it back
    </Button>
  );
}
