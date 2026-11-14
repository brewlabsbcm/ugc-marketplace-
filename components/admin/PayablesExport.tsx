'use client';

import { Download } from 'lucide-react';
import Button from '@/components/shared/Button';
import type { Payable } from '@/lib/data/finance';
import { toast } from '@/lib/toast';

const csvCell = (value: string | number | null) => {
  const text = value === null ? '' : String(value);
  // Quote everything; neutralise spreadsheet formulas.
  return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

/** "Download to pay" as a spreadsheet for the bank run. */
export default function PayablesExport({ rows }: { rows: Payable[] }) {
  const download = () => {
    const header = ['Creator', 'Brand', 'Campaign', 'Amount (INR)', 'Finished', 'Invoice received'];
    const lines = rows.map((p) =>
      [p.creatorName, p.brandName, p.briefTitle, p.amount, p.completedAt?.slice(0, 10) ?? null, p.invoiceAt?.slice(0, 10) ?? null]
        .map(csvCell)
        .join(',')
    );
    const blob = new Blob([[header.map(csvCell).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bcn-to-pay-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Downloaded', `${rows.length} creator${rows.length === 1 ? '' : 's'} to pay.`);
  };
  return (
    <Button variant="secondary" size="small" onClick={download}>
      <Download size={15} aria-hidden="true" /> Download to pay
    </Button>
  );
}
