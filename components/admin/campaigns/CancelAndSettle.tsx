'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cancelWithSettlement } from '@/app/actions/campaign';
import { cancellationSettlement, type WorkState } from '@/lib/domain/money';
import { parseRupees } from '@/lib/schemas/campaign';
import { toast } from '@/lib/toast';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export interface SettleCreator {
  id: string;
  name: string;
  state: WorkState;
  content: number;
  adRights: number;
  posting: number;
  productSent: boolean;
}

const STATE_TEXT: Record<WorkState, string> = { not_signed: 'Not signed', signed_no_video: 'Signed, no video yet', video_sent: 'Video sent' };

interface Choice {
  adUsed: boolean;
  posted: boolean;
  back: boolean;
  /** Typed over the suggestion; null keeps the suggestion. */
  amount: string | null;
}

/**
 * The brand cancelled midway: each creator who agreed, what the rules suggest
 * they are owed, and BCN's final figure. Nothing happens until it is confirmed,
 * then all of it happens together.
 */
export default function CancelAndSettle({ campaignId, creators, invoiced }: { campaignId: string; creators: SettleCreator[]; invoiced: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, start] = useTransition();
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const choice = (c: SettleCreator): Choice => choices[c.id] ?? { adUsed: false, posted: false, back: c.productSent, amount: null };
  const set = (c: SettleCreator, patch: Partial<Choice>) => setChoices((all) => ({ ...all, [c.id]: { ...choice(c), ...patch } }));
  const suggested = (c: SettleCreator) => {
    const ch = choice(c);
    return cancellationSettlement({
      state: c.state,
      lines: { videos: 1, contentFeePerVideo: c.content, adRightsMonths: c.adRights ? 1 : null, adRightsFee: c.adRights, postingFee: c.posting },
      adRightsUsed: ch.adUsed,
      postingDone: ch.posted,
    }).amount;
  };
  const amountOf = (c: SettleCreator) => (choice(c).amount === null ? suggested(c) : parseRupees(choice(c).amount!));
  const total = creators.reduce((s, c) => s + (amountOf(c) ?? 0), 0);
  const ready = reason.trim().length >= 5 && creators.every((c) => amountOf(c) !== null);

  const submit = () =>
    start(async () => {
      const r = await toast.action(() =>
        cancelWithSettlement({ campaignId, reason, settlements: creators.map((c) => ({ creatorId: c.id, amount: amountOf(c) ?? 0, productToReturn: choice(c).back && c.productSent })) })
      );
      if (r?.ok) {
        setOpen(false);
        router.refresh();
      }
    });

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="sm">
          Cancel and settle
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Cancel and settle</SheetTitle>
          <SheetDescription>Every creator below comes off the campaign with the amount you confirm. Open offers are withdrawn. This cannot be undone.</SheetDescription>
        </SheetHeader>
        <div className="grid gap-4 px-4">
          <div className="grid gap-1.5">
            <Label htmlFor="cx-reason">Why it is cancelled (only BCN sees this)</Label>
            <Textarea id="cx-reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          </div>
          {creators.map((c) => {
            const ch = choice(c);
            return (
              <div key={c.id} className="grid gap-2 rounded-lg border p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{c.name}</span>
                  <span className="text-sm text-muted-foreground">{STATE_TEXT[c.state]}</span>
                </div>
                {c.state === 'video_sent' && c.adRights > 0 && (
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={ch.adUsed} onCheckedChange={(v) => set(c, { adUsed: v === true, amount: null })} /> Ad rights used ({inr(c.adRights)})
                  </label>
                )}
                {c.state === 'video_sent' && c.posting > 0 && (
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={ch.posted} onCheckedChange={(v) => set(c, { posted: v === true, amount: null })} /> Already posted ({inr(c.posting)})
                  </label>
                )}
                {c.productSent && (
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={ch.back} onCheckedChange={(v) => set(c, { back: v === true })} /> Send the product back
                  </label>
                )}
                <div className="grid gap-1">
                  <Label htmlFor={`cx-${c.id}`}>Pay them (₹)</Label>
                  <Input id={`cx-${c.id}`} inputMode="numeric" value={ch.amount ?? String(suggested(c))} onChange={(e) => set(c, { amount: e.target.value })} />
                  {c.state === 'signed_no_video' && <span className="text-xs text-muted-foreground">Nothing, or a small fee you choose.</span>}
                </div>
              </div>
            );
          })}
          {invoiced.length > 0 && <p className="text-sm text-muted-foreground">Already invoiced and still to be paid in full: {invoiced.join(', ')}.</p>}
        </div>
        <SheetFooter>
          <Button variant="destructive" disabled={busy || !ready} onClick={submit}>
            {busy ? 'Cancelling' : `Cancel campaign, ${inr(total)} to pay`}
          </Button>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Keep the campaign
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
