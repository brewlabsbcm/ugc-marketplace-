'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export interface ExtraLineValues {
  /** '' when ad rights are not part of the offer. */
  months: string;
  adFee: string;
  posting: string;
}

const NONE = 'none';

/** Ad rights and posting on an offer. Closed until the brief has them or BCN asks for them. */
export default function ExtraLines({ id, value, onChange }: { id: string; value: ExtraLineValues; onChange: (v: ExtraLineValues) => void }) {
  const [open, setOpen] = useState(Boolean(value.months || value.adFee || value.posting));
  if (!open)
    return (
      <Button type="button" variant="link" size="sm" className="h-auto justify-self-start px-0" onClick={() => setOpen(true)}>
        Add ad rights or posting
      </Button>
    );
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-months`}>Ad rights</Label>
        <Select value={value.months || NONE} onValueChange={(m) => onChange({ ...value, months: m === NONE ? '' : m, adFee: m === NONE ? '' : value.adFee })}>
          <SelectTrigger id={`${id}-months`}>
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
        <Label htmlFor={`${id}-ad`}>Ad rights fee (₹)</Label>
        <Input id={`${id}-ad`} inputMode="numeric" disabled={!value.months} value={value.adFee} onChange={(e) => onChange({ ...value, adFee: e.target.value })} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${id}-posting`}>Posting fee (₹)</Label>
        <Input id={`${id}-posting`} inputMode="numeric" value={value.posting} onChange={(e) => onChange({ ...value, posting: e.target.value })} />
      </div>
    </div>
  );
}
