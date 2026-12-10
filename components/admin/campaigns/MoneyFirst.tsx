'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { BriefView } from '@/lib/data/campaigns';
import { MoneyPanel } from './MoneyPanel';

/**
 * A new brief's money and dates come before its creators: offers start from
 * these amounts and every due date is worked back from the final one. Opens by
 * itself the first time, so nobody has to find it.
 */
export default function MoneyFirst({ view }: { view: BriefView }) {
  const missing = !view.money || !view.plan;
  const [open, setOpen] = useState(missing);
  return (
    <>
      {missing && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3">
          <p className="text-sm">
            <strong>Set the money and final date first.</strong> Offers start from these amounts, and every due date comes from the final date.
          </p>
          <Button size="sm" onClick={() => setOpen(true)}>
            Set money and dates
          </Button>
        </div>
      )}
      {open && <MoneyPanel view={view} onClose={() => setOpen(false)} />}
    </>
  );
}
