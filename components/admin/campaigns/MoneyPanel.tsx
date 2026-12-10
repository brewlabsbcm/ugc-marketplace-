'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { saveBriefMoney } from '@/app/actions/brief-money';
import { breakdown } from '@/lib/domain/money';
import { toast } from '@/lib/toast';
import type { BriefView } from '@/lib/data/campaigns';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const toNumber = (s: string) => Number(s.replace(/[^\d]/g, '')) || 0;
const NONE = 'none';

/**
 * A brief's money lines, the most BCN can pay one creator, the final delivery
 * date and the two approval switches. BCN's side only: creators see the
 * breakdown and total, never the maximum; brands see none of the money.
 */
export function MoneyPanel({ view, onClose }: { view: BriefView; onClose: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const m = view.money;
  const [videos, setVideos] = useState(String(m?.videos ?? view.brief.videos_needed ?? 1));
  const [content, setContent] = useState(m ? String(m.content_fee_per_video) : '');
  const [months, setMonths] = useState(m?.ad_rights_months ? String(m.ad_rights_months) : NONE);
  const [adFee, setAdFee] = useState(m?.ad_rights_fee ? String(m.ad_rights_fee) : '');
  const [posting, setPosting] = useState(m?.posting_fee ? String(m.posting_fee) : '');
  const [max, setMax] = useState(view.maximum ? String(view.maximum) : '');
  const [finalOn, setFinalOn] = useState(view.plan?.final_delivery_on ?? view.brief.deadline ?? '');
  const [approveCreators, setApproveCreators] = useState(view.plan?.approve_creators ?? false);
  const [approveScripts, setApproveScripts] = useState(view.plan?.approve_scripts ?? false);

  const lines = breakdown({
    videos: toNumber(videos),
    contentFeePerVideo: toNumber(content),
    adRightsMonths: months === NONE ? null : (Number(months) as 1 | 3 | 6 | 12),
    adRightsFee: months === NONE ? 0 : toNumber(adFee),
    postingFee: toNumber(posting),
  });
  const above = max !== '' && lines.total > toNumber(max);

  const save = () =>
    startTransition(async () => {
      const result = await toast.action(() =>
        saveBriefMoney(view.brief.id, {
          videos,
          contentFeePerVideo: toNumber(content),
          adRightsMonths: months === NONE ? '' : Number(months),
          adRightsFee: months === NONE ? 0 : toNumber(adFee),
          postingFee: toNumber(posting),
          maxPerCreator: max === '' ? '' : toNumber(max),
          finalDeliveryOn: finalOn,
          approveCreators,
          approveScripts,
        })
      );
      if (result?.ok) {
        onClose();
        router.refresh();
      }
    });

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Money and dates</SheetTitle>
          <SheetDescription>{view.brief.title}</SheetDescription>
        </SheetHeader>
        <div className="grid gap-5 px-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="mp-videos">Videos</Label>
              <Input id="mp-videos" inputMode="numeric" value={videos} onChange={(e) => setVideos(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="mp-content">Content fee per video</Label>
              <Input id="mp-content" inputMode="numeric" value={content} onChange={(e) => setContent(e.target.value)} placeholder="8,000" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="mp-months">Ad rights</Label>
              <Select value={months} onValueChange={setMonths}>
                <SelectTrigger id="mp-months">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Not needed</SelectItem>
                  {[1, 3, 6, 12].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} month{n === 1 ? '' : 's'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="mp-ad">Ad rights fee</Label>
              <Input id="mp-ad" inputMode="numeric" disabled={months === NONE} value={adFee} onChange={(e) => setAdFee(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mp-posting">Posting on their own page</Label>
            <Input id="mp-posting" inputMode="numeric" value={posting} onChange={(e) => setPosting(e.target.value)} placeholder="Leave empty if not needed" />
          </div>
          <p className="text-sm font-medium" aria-live="polite">
            Creator sees {inr(lines.total)} in all
          </p>
          <div className="grid gap-1.5">
            <Label htmlFor="mp-max">Most we can pay one creator</Label>
            <Input id="mp-max" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} placeholder="Only BCN sees this" />
            {above && <p className="text-sm text-[var(--status-danger)]">The total above is more than this maximum.</p>}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="mp-final">Final delivery date</Label>
            <Input id="mp-final" type="date" value={finalOn} onChange={(e) => setFinalOn(e.target.value)} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="mp-ac">Brand approves each creator</Label>
            <Switch id="mp-ac" checked={approveCreators} onCheckedChange={setApproveCreators} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="mp-as">Brand approves each script</Label>
            <Switch id="mp-as" checked={approveScripts} onCheckedChange={setApproveScripts} />
          </div>
        </div>
        <SheetFooter>
          <Button onClick={save} disabled={isPending || !toNumber(content) || !finalOn}>
            {isPending ? 'Saving' : 'Save'}
          </Button>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
