'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useConfirm } from '@/components/shared/useConfirm';
import DocPreview from '@/components/shared/DocPreview';
import { shareScript } from '@/app/actions/brief';
import type { Deliverable } from '@/lib/types';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/utils';

/**
 * The one place a creator's script is written. The creator only ever reads it.
 * When the brand approves scripts on the brief, saving sends it to the brand
 * first and this says where it stands.
 */
export default function ScriptShare({
  script,
  creatorId,
  brandId,
  briefId,
  slot = 1,
  brandApproves = false,
}: {
  script: Deliverable | null;
  /** Which video it's for (migration 0050); Video 1's covers the rest. */
  slot?: number;
  creatorId: string;
  brandId: string;
  briefId: string;
  brandApproves?: boolean;
}) {
  const [content, setContent] = useState(script?.content ?? '');
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  const router = useRouter();
  const sentBack = script?.status === 'rejected';
  const unchanged = Boolean(script) && !sentBack && content.trim() === script!.content;

  const submit = () => {
    setError('');
    startTransition(async () => {
      const result = await toast.action(() => shareScript(briefId, creatorId, content, brandId, slot));
      if (!result) return;
      if (!result.ok) setError(result.message);
      else router.refresh();
    });
  };

  const label = brandApproves ? (script ? 'Send the new version to the brand' : 'Send to the brand') : script ? 'Update script' : 'Share script';

  return (
    <div className="grid gap-2">
      {script?.status === 'pending_brand' && <p className="text-sm font-medium">With the brand. The creator cannot see it yet.</p>}
      {sentBack && (
        <p className="rounded-md bg-[var(--danger-wash)] px-3 py-2 text-sm text-[var(--danger)]">
          The brand asked for changes{script?.feedback ? `: “${script.feedback}”` : '.'}
        </p>
      )}
      {script?.status === 'approved' && script.brand_decided_at && <p className="text-sm text-muted-foreground">Brand approved {formatDate(script.brand_decided_at)}.</p>}
      <Textarea
        rows={2}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Paste a link to the script (Google Doc, Notion or Drive)"
        disabled={isPending}
        aria-label="Script link"
      />
      {content.trim() && <DocPreview content={content} hint="If it asks you to sign in, share the doc as “anyone with the link can view”." />}
      {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
      <Button
        variant="outline"
        size="sm"
        className="justify-self-start"
        disabled={isPending || !content.trim() || unchanged}
        onClick={() =>
          confirm(
            brandApproves
              ? { title: 'Send this script to the brand?', message: 'The creator sees it once the brand approves.', confirmLabel: 'Send to the brand' }
              : script
                ? { title: 'Update the script?', message: 'The creator sees the new link.', confirmLabel: 'Update script' }
                : { title: 'Share the script with the creator?', message: 'The creator is emailed.', confirmLabel: 'Share and email them' },
            submit
          )
        }
      >
        {isPending ? 'Saving' : label}
      </Button>
      {confirmDialog}
    </div>
  );
}
