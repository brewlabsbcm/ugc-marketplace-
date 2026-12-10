'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { requestCampaign } from '@/app/actions/brand-request';
import { toast } from '@/lib/toast';
import { ROUTES } from '@/lib/routes';

/** One box. BCN writes the brief. */
export default function RequestCampaign() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [isPending, startTransition] = useTransition();
  const send = () =>
    startTransition(async () => {
      const result = await toast.action(() => requestCampaign(text));
      if (result?.ok) router.push(ROUTES.brand.campaigns);
    });
  return (
    <div className="grid max-w-xl gap-3">
      <Label htmlFor="request-text">What do you want to make?</Label>
      <Textarea id="request-text" rows={8} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      <div>
        <Button onClick={send} disabled={isPending || text.trim().length < 10}>
          {isPending ? 'Sending' : 'Send request'}
        </Button>
      </div>
    </div>
  );
}
