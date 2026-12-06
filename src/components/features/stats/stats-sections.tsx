import type { ReactNode } from "react";
import { CalendarDays, Flame, Heart, Star, Trophy } from "lucide-react";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { formatShortDate } from "@/lib/release-state";
import { plural, type StatsReport } from "@/lib/stats/report";
import { cn } from "@/lib/utils";
import { ActivityMap, MonthColumns, OrderedColumns, RankedBars, SplitBar, StarHistogram } from "./charts";
import { TitleRow } from "./stats-titles";

/** The card recipe (DESIGN.md Components: `bg-card border rounded-xl`) with the widget title row. */
export function Panel({
  title,
  icon,
  className,
  children,
}: {
  title?: string;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("min-w-0 rounded-xl border bg-card p-4 md:p-5", className)}>
      {title && (
        <h3 className="mb-4 flex items-center gap-1.5 text-sm font-semibold">
          {icon && <span className="text-brand">{icon}</span>}
          {title}
        </h3>
      )}
      {children}
    </div>
  );
}

function Fact({ icon, value, label }: { icon: ReactNode; value: string; label: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex size-9 flex-shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand">{icon}</span>
      <div className="min-w-0">
        <p className="truncate text-base font-semibold tracking-tight tabular-nums">{value}</p>
        <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

function YearPanel({ year }: { year: NonNullable<StatsReport["year"]> }) {
  const prev = year.previousSamePeriod;
  let compare: string | null = null;
  if (prev !== null) {
    const diff = year.watches - prev;
    compare =
      diff === 0
        ? `Level with this point in ${year.year - 1}.`
        : `${plural(Math.abs(diff), "watch", "watches")} ${diff > 0 ? "more" : "fewer"} than by this point in ${year.year - 1}.`;
  }
  return (
    <Panel title={`${year.year} so far`}>
      <p className="text-3xl font-bold tracking-tight tabular-nums">{year.watches.toLocaleString("en-US")}</p>
      <p className="text-xs font-medium text-muted-foreground">{year.watches === 1 ? "watch" : "watches"}</p>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
        {[
          ["Hours", year.hours],
          ["Films", year.films],
          ["Episodes", year.episodes],
        ].map(([label, n]) => (
          <div key={label}>
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className="font-semibold tabular-nums">{Number(n).toLocaleString("en-US")}</dd>
          </div>
        ))}
      </dl>
      {compare && <p className="mt-4 border-t pt-3 text-xs font-medium text-muted-foreground">{compare}</p>}
    </Panel>
  );
}

export function ActivitySection({ report }: { report: StatsReport }) {
  const peak = report.peakWeekday !== null ? report.weekdays[report.peakWeekday] : null;
  return (
    <section className="space-y-4">
      <SectionHeading>Activity</SectionHeading>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Last 12 months">
          <MonthColumns months={report.months} />
        </Panel>
        {report.year ? (
          <YearPanel year={report.year} />
        ) : (
          <Panel title="Hours by kind">
            <SplitBar films={report.totals.filmHours} series={report.totals.seriesHours} />
          </Panel>
        )}
      </div>
      <Panel title="Every day of the last year">
        <ActivityMap byDay={report.byDay} asOf={report.asOf} />
        <div className="mt-5 grid grid-cols-2 gap-4 border-t pt-4 md:grid-cols-4">
          <Fact icon={<Flame className="size-4" />} value={plural(report.streaks.current, "day")} label="Current streak" />
          <Fact icon={<Trophy className="size-4" />} value={plural(report.streaks.longest, "day")} label="Longest streak" />
          <Fact
            icon={<CalendarDays className="size-4" />}
            value={report.busiestDay ? formatShortDate(report.busiestDay.day, report.asOf) : "None yet"}
            label={report.busiestDay ? `Busiest day, ${plural(report.busiestDay.count, "watch", "watches")}` : "Busiest day"}
          />
          <Fact icon={<CalendarDays className="size-4" />} value={peak ? `${peak.label}s` : "None yet"} label="Favourite day to watch" />
        </div>
      </Panel>
      {report.peakWeekday !== null && (
        <div className={cn("grid gap-4", report.year && "md:grid-cols-2")}>
          <Panel title="By day of the week">
            <OrderedColumns
              data={report.weekdays.map((d) => ({ label: d.short, count: d.count, title: `${d.label}: ${d.count}` }))}
              highlight={report.peakWeekday}
            />
          </Panel>
          {report.year && (
            <Panel title="Hours by kind">
              <p className="mb-4 text-sm text-muted-foreground">
                {report.totals.filmHours >= report.totals.seriesHours
                  ? "More of the time goes to films."
                  : "More of the time goes to shows."}
              </p>
              <SplitBar films={report.totals.filmHours} series={report.totals.seriesHours} />
            </Panel>
          )}
        </div>
      )}
    </section>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className="relative inline-block size-5" aria-hidden>
            <Star className="absolute inset-0 size-5 text-muted-foreground/40" strokeWidth={1.75} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className="size-5 fill-brand text-brand" strokeWidth={1.75} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

function crowdLine(delta: number | null, titles: number): string | null {
  if (delta === null || titles < 3) return null;
  const abs = Math.abs(delta);
  if (abs < 0.15) return `In line with TMDB voters on the same ${plural(titles, "title")}.`;
  return `${abs.toLocaleString("en-US")}★ ${delta > 0 ? "more generous" : "tougher"} than TMDB voters on the same ${plural(titles, "title")}.`;
}

export function RatingsSection({ report }: { report: StatsReport }) {
  const r = report.ratings;
  if (r.count === 0 && r.loved === 0) return null;
  const crowd = crowdLine(r.crowdDeltaStars, r.crowdTitles);
  return (
    <section className="space-y-4">
      <SectionHeading>Ratings</SectionHeading>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel>
          {r.averageStars !== null ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-3xl font-bold tracking-tight tabular-nums">{r.averageStars.toFixed(1)}</p>
                <Stars value={r.averageStars} />
              </div>
              <p className="mt-1 text-xs font-medium text-muted-foreground">Average rating</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No star ratings yet.</p>
          )}
          <div className="mt-5 grid grid-cols-2 gap-4 border-t pt-4">
            <Fact icon={<Star className="size-4" />} value={r.count.toLocaleString("en-US")} label="Rated" />
            <Fact icon={<Heart className="size-4" />} value={r.loved.toLocaleString("en-US")} label="Loved" />
          </div>
          {crowd && <p className="mt-4 text-sm text-muted-foreground">{crowd}</p>}
        </Panel>
        {r.count > 0 && (
          <Panel title="How the stars spread">
            <StarHistogram histogram={r.histogram} />
          </Panel>
        )}
      </div>
      {r.topRated.length > 0 && (
        <TitleRow
          label="Rated highest"
          titles={r.topRated.map((t) => ({ ...t, sub: `${t.stars}★` }))}
        />
      )}
    </section>
  );
}

export function TasteSection({ report }: { report: StatsReport }) {
  const blocks: { title: string; node: ReactNode }[] = [];
  if (report.genres.length > 0) blocks.push({ title: "Genres", node: <RankedBars data={report.genres} /> });
  if (report.decades.length > 0) {
    // "’90s" when the short forms are unambiguous (no 1920s next to 2020s).
    const short = report.decades.map((d) => d.label.replace(/^\d\d(\d\d)s$/, "’$1s"));
    const labels = new Set(short).size === short.length ? short : report.decades.map((d) => d.label);
    const top = report.decades.reduce((best, d, i) => (d.count > (report.decades[best]?.count ?? 0) ? i : best), 0);
    blocks.push({
      title: "Decades",
      node: (
        <OrderedColumns
          data={report.decades.map((d, i) => ({ id: d.label, label: labels[i] ?? d.label, count: d.count, title: `${d.label}: ${d.count}` }))}
          highlight={top}
          heightClass="h-36"
        />
      ),
    });
  }
  if (report.countries.length > 0) blocks.push({ title: "Countries", node: <RankedBars data={report.countries} /> });
  if (report.languages.length > 0) blocks.push({ title: "Languages", node: <RankedBars data={report.languages} /> });
  if (blocks.length === 0) return null;
  return (
    <section className="space-y-4">
      <SectionHeading>Taste</SectionHeading>
      <p className="-mt-2 text-sm text-muted-foreground">Each title counts once, however many times it was watched.</p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {blocks.map((b) => (
          <Panel key={b.title} title={b.title}>
            {b.node}
          </Panel>
        ))}
      </div>
    </section>
  );
}
