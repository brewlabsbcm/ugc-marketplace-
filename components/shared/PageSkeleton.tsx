import { Skeleton } from '@/components/ui/skeleton';

/**
 * Shown the moment a panel link is clicked, while the next page loads, so
 * every click answers at once. Shapes only (title, line, cards, list), sized
 * like the real page so nothing jumps when it arrives.
 */
export default function PageSkeleton({ cards = 3, rows = 5 }: { cards?: number; rows?: number }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80 max-w-full" />
      {cards > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: cards }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      )}
      <div className="flex flex-col gap-2">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    </div>
  );
}
