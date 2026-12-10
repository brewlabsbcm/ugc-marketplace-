'use client';

import { useTransition } from 'react';
import { RefreshCw, Send } from '@/components/ui/icons';
import { useRouter } from 'next/navigation';
import Button from '@/components/shared/Button';
import { sendTestTeamUpdate } from '@/app/actions/health';
import { toast } from '@/lib/toast';

/** Re-run every check, and post a test update to Slack. */
export default function HealthActions() {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [sending, startSend] = useTransition();

  return (
    <>
      <Button variant="secondary" size="small" onClick={() => startRefresh(() => router.refresh())} disabled={refreshing}>
        <RefreshCw size={15} aria-hidden="true" /> {refreshing ? 'Checking' : 'Check again'}
      </Button>
      <Button
        variant="secondary"
        size="small"
        onClick={() => startSend(async () => void (await toast.action(sendTestTeamUpdate)))}
        disabled={sending}
      >
        <Send size={15} aria-hidden="true" /> {sending ? 'Posting' : 'Test Slack'}
      </Button>
    </>
  );
}
