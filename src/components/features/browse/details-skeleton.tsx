/** The loading state of the /browse details list (its own file: the list itself is lazy). */
export function DetailsListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <ul className="grid grid-cols-1 gap-3 md:gap-4 min-[100rem]:grid-cols-2" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <li
          key={i}
          className="grid grid-cols-[88px_minmax(0,1fr)] gap-4 rounded-xl bg-card p-3 ring-1 ring-border/60 md:grid-cols-[260px_minmax(0,1fr)] md:p-4 lg:grid-cols-[300px_minmax(0,1fr)]"
        >
          <span className="aspect-[2/3] rounded-lg bg-muted animate-pulse md:aspect-video" />
          <span className="space-y-3 py-1">
            <span className="block h-5 w-2/3 rounded bg-muted animate-pulse" />
            <span className="block h-3.5 w-1/3 rounded bg-muted animate-pulse" />
            <span className="block h-3.5 w-full rounded bg-muted animate-pulse" />
          </span>
        </li>
      ))}
    </ul>
  );
}
