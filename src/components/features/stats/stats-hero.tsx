/* eslint-disable @next/next/no-img-element -- TMDB posters as lazy <img> (image optimization is off globally) */
import type { ReactNode } from "react";
import { TMDB_IMAGE_BASE } from "@/lib/constants";
import { formatMonthYear } from "@/lib/release-state";
import type { StatsReport } from "@/lib/stats/report";

/*
 * The stats hero: the posters of what was actually watched, laid out as a
 * slightly tilted contact sheet behind the headline number. The band is
 * always dark (`bg-hero-base`, like every hero), so its text is white
 * (DESIGN.md: content over imagery). Posters fade into the base from the
 * text side; on phones they sit behind the top and fade downwards.
 */

const WALL_COLUMNS = 6;

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <div className="min-w-0 border-l border-white/15 pl-3 first:border-l-0 first:pl-0 md:pl-4">
      <p className="text-xl md:text-2xl font-bold tracking-tight tabular-nums text-white">
        {value.toLocaleString("en-US")}
      </p>
      <p className="truncate text-xs font-medium text-white/65">{label}</p>
    </div>
  );
}

export function StatsHero({
  report,
  title,
  avatar,
  actions,
}: {
  report: StatsReport;
  /** The page title: "Your stats", "Ada's stats". */
  title: string;
  avatar?: ReactNode;
  /** Top-right links (public page, full stats). */
  actions?: ReactNode;
}) {
  const t = report.totals;
  // Fill whole rows of the wall: repeat the posters when there are few.
  const wall = report.posterWall;
  const tiles =
    wall.length === 0
      ? []
      : Array.from({ length: WALL_COLUMNS * 4 }, (_, i) => wall[i % wall.length]).filter(
          (p): p is NonNullable<typeof p> => Boolean(p)
        );
  const since = report.firstWatched ? formatMonthYear(report.firstWatched) : null;

  return (
    <section className="relative isolate overflow-hidden rounded-xl bg-hero-base text-white">
      {tiles.length > 0 && (
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-16 -z-10 w-[130%] rotate-[-6deg] md:-top-24 md:w-[62%] lg:w-[54%]"
        >
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${WALL_COLUMNS}, minmax(0, 1fr))` }}>
            {tiles.map((p, i) => (
              <span key={`${p.kind}-${p.id}-${i}`} className="block aspect-[2/3] overflow-hidden rounded-lg bg-white/5">
                <img
                  src={`${TMDB_IMAGE_BASE}/w185${p.posterPath}`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover opacity-70"
                />
              </span>
            ))}
          </div>
        </div>
      )}
      {/* Fades: from the text side on desktop, from the bottom on phones. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-hero-base from-45% via-hero-base/85 to-hero-base/30 md:bg-gradient-to-r md:from-35% md:via-hero-base/80 md:to-hero-base/10" />

      <div className="flex flex-col gap-8 p-5 pt-40 sm:pt-48 md:min-h-[22rem] md:justify-between md:p-8 md:pt-8 lg:p-10">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            {avatar}
            <h1 className="truncate text-2xl md:text-3xl font-bold tracking-tight">{title}</h1>
          </div>
          {actions && <div className="flex flex-shrink-0 flex-wrap justify-end gap-2">{actions}</div>}
        </div>

        <div className="max-w-xl">
          <p className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight tabular-nums">
            {t.hours.toLocaleString("en-US")} {t.hours === 1 ? "hour" : "hours"}
          </p>
          <p className="mt-2 text-sm md:text-base text-white/80 leading-relaxed">
            of films and shows, about {t.days.toLocaleString("en-US")} {t.days === 1 ? "day" : "days"} end to end
            {since ? `. Logging since ${since}.` : "."}
          </p>
        </div>

        <div className="grid max-w-2xl grid-cols-4 gap-2">
          {heroFigures(t).map((f) => (
            <Figure key={f.label} value={f.value} label={f.label} />
          ))}
        </div>
      </div>
    </section>
  );
}

/** The figures worth showing: a zero says nothing (a films-only diary has no "0 Shows"). */
function heroFigures(t: StatsReport["totals"]): { value: number; label: string }[] {
  const all = [
    { value: t.films, label: t.films === 1 ? "Film" : "Films" },
    { value: t.episodes, label: t.episodes === 1 ? "Episode" : "Episodes" },
    { value: t.shows, label: t.shows === 1 ? "Show" : "Shows" },
    { value: t.showsFinished, label: "Finished" },
  ];
  const shown = all.filter((f) => f.value > 0);
  return shown.length > 0 ? shown : all.slice(0, 2);
}
