import type { ReactNode } from 'react';
import { LockClosedIcon } from '@radix-ui/react-icons';
import { cn } from '@/lib/utils';

/**
 * The locked-step pattern: a step that is not open yet says what must happen
 * first, in one line, instead of hiding or disabling silently. The server and
 * database refuse the action as well; this only explains it.
 */
export function LockedStep({
  title,
  reason,
  open,
  children,
  className,
}: {
  title: string;
  /** What has to be done first, for example "Unlocks when the script is ready". */
  reason: string;
  open: boolean;
  children?: ReactNode;
  className?: string;
}) {
  if (open) {
    return (
      <section className={cn('rounded-lg border bg-card p-4', className)}>
        <h3 className="text-sm font-semibold">{title}</h3>
        <div className="mt-2">{children}</div>
      </section>
    );
  }
  return (
    <section className={cn('rounded-lg border bg-lock-wash p-4 text-muted-foreground', className)} aria-disabled="true">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <LockClosedIcon className="size-3.5" aria-hidden />
        {title}
      </h3>
      <p className="mt-1 text-sm">{reason}</p>
    </section>
  );
}
