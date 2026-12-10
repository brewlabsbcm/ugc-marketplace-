'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { answerCampaignTransfer, reassignCampaign, requestCampaignTransfer } from '@/app/actions/transfers';
import { toast } from '@/lib/toast';

type Person = { email: string; name: string };

/**
 * Who owns the campaign, and handing it over. The owner asks and the other
 * person accepts; a Super Admin can reassign without waiting, with a reason.
 */
export default function Ownership({
  campaignId,
  owner,
  people,
  me,
  pending,
  canReassign,
}: {
  campaignId: string;
  owner: string | null;
  /** Staff who can own campaigns. */
  people: Person[];
  me: string;
  pending: { id: string; from: string; to: string } | null;
  canReassign: boolean;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [mode, setMode] = useState<'ask' | 'reassign' | null>(null);
  const [to, setTo] = useState('');
  const [text, setText] = useState('');
  const nameOf = (email: string | null) => (email ? (people.find((p) => p.email === email)?.name ?? email.split('@')[0]) : 'Nobody');
  const mine = owner === me;

  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await toast.action(fn);
      if (r?.ok) {
        setMode(null);
        setTo('');
        setText('');
        router.refresh();
      }
    });

  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      <span className="text-muted-foreground">
        Owner: <strong className="text-foreground">{mine ? 'You' : nameOf(owner)}</strong>
      </span>
      {pending ? (
        pending.to === me ? (
          <>
            <span>{nameOf(pending.from)} wants to hand this to you.</span>
            <Button size="sm" disabled={busy} onClick={() => run(() => answerCampaignTransfer(pending.id, 'accept'))}>
              Accept
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => answerCampaignTransfer(pending.id, 'decline'))}>
              Decline
            </Button>
          </>
        ) : (
          <>
            <span className="text-muted-foreground">Waiting for {nameOf(pending.to)} to accept.</span>
            {pending.from === me && (
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => answerCampaignTransfer(pending.id, 'cancel'))}>
                Cancel request
              </Button>
            )}
          </>
        )
      ) : (
        mine && (
          <Button size="sm" variant="ghost" onClick={() => setMode('ask')}>
            Hand over
          </Button>
        )
      )}
      {canReassign && !mine && (
        <Button size="sm" variant="ghost" onClick={() => setMode('reassign')}>
          Reassign
        </Button>
      )}

      <Dialog open={mode !== null} onOpenChange={(o) => !o && setMode(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{mode === 'reassign' ? 'Reassign this campaign' : 'Hand over this campaign'}</DialogTitle>
            <DialogDescription>{mode === 'reassign' ? 'It moves at once, without them accepting. Recorded with your reason.' : 'Nothing changes until they accept. It shows in both your To-do lists.'}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="own-to">New owner</Label>
              <Select value={to} onValueChange={setTo}>
                <SelectTrigger id="own-to">
                  <SelectValue placeholder="Pick a person" />
                </SelectTrigger>
                <SelectContent>
                  {people
                    .filter((p) => p.email !== owner)
                    .map((p) => (
                      <SelectItem key={p.email} value={p.email}>
                        {p.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="own-text">{mode === 'reassign' ? 'Reason' : 'Note (optional)'}</Label>
              <Input id="own-text" value={text} onChange={(e) => setText(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMode(null)}>
              Cancel
            </Button>
            <Button disabled={busy || !to || (mode === 'reassign' && text.trim().length < 5)} onClick={() => run(() => (mode === 'reassign' ? reassignCampaign(campaignId, to, text) : requestCampaignTransfer(campaignId, to, text)))}>
              {mode === 'reassign' ? 'Reassign' : 'Send request'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
