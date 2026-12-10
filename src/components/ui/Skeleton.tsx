// Grey shimmering placeholders shown while data loads (feels faster than
// "Loading…" text on slow mobile data).
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

// A list of card-shaped placeholders: avatar + two lines.
export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" role="status" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="bg-surface-card rounded-xl p-md custom-shadow flex items-center gap-3">
          <Skeleton className="w-11 h-11 !rounded-full shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-6 w-16 !rounded-full" />
        </div>
      ))}
    </div>
  );
}

// A row of stat-card placeholders.
export function SkeletonStats({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-card-gap" role="status" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="bg-surface-card rounded-xl p-md custom-shadow space-y-3">
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="h-7 w-1/2" />
        </div>
      ))}
    </div>
  );
}
