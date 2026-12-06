import { cn } from "@/lib/utils";
import type { StatsReport } from "@/lib/stats/report";

/*
 * Stats charts: plain server-rendered HTML/CSS (zero JS), theme tokens only.
 * One series each, so they wear the brand (the profile owner's accent on
 * /u/<name>/stats, the viewer's on /stats). Values are always printed or in
 * the tooltip; nothing is colour-alone.
 */

const DAY_MS = 86_400_000;

/** The last 12 months as columns, the count over each bar, the busiest one solid. */
export function MonthColumns({ months }: { months: StatsReport["months"] }) {
  const max = Math.max(1, ...months.map((m) => m.count));
  const peak = months.reduce((best, m, i) => (m.count > (months[best]?.count ?? 0) ? i : best), 0);
  return (
    <div>
      <div className="flex h-36 items-end gap-1 md:gap-1.5">
        {months.map((m, i) => (
          <div key={m.month} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${m.label} ${m.month.slice(0, 4)}: ${m.count}`}>
            <span className={cn("mb-1 text-center text-[10px] font-semibold tabular-nums", m.count > 0 ? "text-foreground" : "text-transparent")}>
              {m.count}
            </span>
            <div
              className={cn("rounded-t-sm", i === peak && m.count > 0 ? "bg-brand" : "bg-brand/45")}
              style={{ height: `${Math.max(m.count > 0 ? 3 : 1, (m.count / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1 md:gap-1.5 border-t border-border pt-1.5">
        {months.map((m) => (
          <span key={m.month} className="min-w-0 flex-1 text-center text-[10px] font-medium text-muted-foreground">
            <span className="md:hidden">{m.label.slice(0, 1)}</span>
            <span className="hidden md:inline">{m.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Horizontal bars with the label above the bar (no truncation of long names). */
export function RankedBars({ data, max: limit = 8 }: { data: { label: string; count: number }[]; max?: number }) {
  const rows = data.slice(0, limit);
  const top = Math.max(1, ...rows.map((d) => d.count));
  return (
    <ol className="space-y-2.5">
      {rows.map((d) => (
        <li key={d.label}>
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="min-w-0 truncate font-medium text-foreground">{d.label}</span>
            <span className="flex-shrink-0 tabular-nums text-muted-foreground">{d.count}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-brand/70" style={{ width: `${(d.count / top) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Columns in their natural order (decades, weekdays), the top one solid. */
export function OrderedColumns({
  data,
  highlight,
  heightClass = "h-28",
}: {
  data: { id?: string; label: string; count: number; title?: string }[];
  highlight?: number | null;
  heightClass?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div>
      <div className={cn("flex items-end gap-1.5", heightClass)}>
        {data.map((d, i) => (
          <div key={d.id ?? d.label} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={d.title ?? `${d.label}: ${d.count}`}>
            <span className="mb-1 text-center text-[10px] font-semibold tabular-nums text-muted-foreground">{d.count > 0 ? d.count : ""}</span>
            <div
              className={cn("rounded-t-sm", i === highlight ? "bg-brand" : "bg-brand/45")}
              style={{ height: `${Math.max(d.count > 0 ? 4 : 1, (d.count / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1.5 border-t border-border pt-1.5">
        {data.map((d) => (
          <span key={d.id ?? d.label} className="min-w-0 flex-1 truncate text-center text-[10px] font-medium text-muted-foreground">
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Ten half-star steps, 0.5 to 5. */
export function StarHistogram({ histogram }: { histogram: number[] }) {
  const data = histogram.map((count, i) => ({
    id: String(i),
    label: i % 2 === 1 ? `${(i + 1) / 2}★` : "",
    count,
    title: `${(i + 1) / 2} stars: ${count}`,
  }));
  const peak = histogram.reduce((best, n, i) => (n > (histogram[best] ?? 0) ? i : best), 0);
  return <OrderedColumns data={data} highlight={histogram[peak] ? peak : null} heightClass="h-24" />;
}

// Five intensity steps (static class strings so Tailwind keeps them).
const LEVELS = ["bg-foreground/[0.07]", "bg-brand/30", "bg-brand/55", "bg-brand/80", "bg-brand"];

function level(count: number, max: number): number {
  if (count <= 0) return 0;
  if (max <= 4) return Math.min(4, count);
  const f = count / max;
  if (f <= 0.25) return 1;
  if (f <= 0.5) return 2;
  if (f <= 0.75) return 3;
  return 4;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * A year of days, one column per week (Monday on top), ending on the
 * report's day. Phones scroll it sideways and open at the newest week
 * (`dir="rtl"` on the scroller, LTR inside).
 */
export function ActivityMap({ byDay, asOf }: { byDay: Record<string, number>; asOf: string }) {
  const end = Date.parse(`${asOf}T00:00:00Z`);
  const endMondayOffset = (new Date(end).getUTCDay() + 6) % 7;
  const weeks = 53;
  const start = end - endMondayOffset * DAY_MS - (weeks - 1) * 7 * DAY_MS;
  const max = Math.max(0, ...Object.values(byDay));

  const cells: { key: string; count: number; future: boolean }[] = [];
  const monthLabels: { col: number; label: string }[] = [];
  for (let w = 0; w < weeks; w += 1) {
    for (let d = 0; d < 7; d += 1) {
      const t = start + (w * 7 + d) * DAY_MS;
      const key = new Date(t).toISOString().slice(0, 10);
      if (d === 0) {
        const month = Number(key.slice(5, 7)) - 1;
        const prev = monthLabels[monthLabels.length - 1];
        const day = Number(key.slice(8, 10));
        if (day <= 7 && (!prev || prev.col < w - 2)) monthLabels.push({ col: w, label: MONTHS[month] ?? "" });
      }
      cells.push({ key, count: byDay[key] ?? 0, future: t > end });
    }
  }

  return (
    <div>
      <div dir="rtl" className="-mx-4 overflow-x-auto px-4 pb-1 scrollbar-hide md:mx-0 md:px-0">
        <div dir="ltr" className="min-w-[640px]">
          <div className="relative mb-1 h-4" aria-hidden>
            {monthLabels.map((m) => (
              <span
                key={`${m.col}-${m.label}`}
                className="absolute text-[10px] font-medium text-muted-foreground"
                style={{ left: `${(m.col / weeks) * 100}%` }}
              >
                {m.label}
              </span>
            ))}
          </div>
          <div
            className="grid grid-flow-col grid-rows-7 gap-[3px]"
            style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }}
            role="img"
            aria-label={`Watches per day over the last year, ${Object.values(byDay).reduce((a, b) => a + b, 0)} in total`}
          >
            {cells.map((c) =>
              c.future ? (
                <span key={c.key} />
              ) : (
                <span
                  key={c.key}
                  title={`${c.key}: ${c.count} ${c.count === 1 ? "watch" : "watches"}`}
                  className={cn("aspect-square w-full rounded-[2px]", LEVELS[level(c.count, max)])}
                />
              )
            )}
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[10px] font-medium text-muted-foreground" aria-hidden>
        Less
        {LEVELS.map((l) => (
          <span key={l} className={cn("size-2.5 rounded-[2px]", l)} />
        ))}
        More
      </div>
    </div>
  );
}

/** Hours split between films and shows: one bar, two values, both printed. */
export function SplitBar({ films, series }: { films: number; series: number }) {
  const total = Math.max(1, films + series);
  const filmPct = Math.round((films / total) * 100);
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-brand" style={{ width: `${filmPct}%` }} />
        <div className="h-full bg-foreground/35" style={{ width: `${100 - filmPct}%` }} />
      </div>
      <div className="mt-2 flex justify-between gap-3 text-xs">
        <span className="flex items-center gap-1.5 font-medium">
          <span className="size-2 rounded-full bg-brand" aria-hidden />
          Films <span className="tabular-nums text-muted-foreground">{films.toLocaleString("en-US")} h</span>
        </span>
        <span className="flex items-center gap-1.5 font-medium">
          <span className="size-2 rounded-full bg-foreground/35" aria-hidden />
          Shows <span className="tabular-nums text-muted-foreground">{series.toLocaleString("en-US")} h</span>
        </span>
      </div>
    </div>
  );
}
