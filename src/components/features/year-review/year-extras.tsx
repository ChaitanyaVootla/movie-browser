import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { SCOPE_COUNTS } from "@/lib/features/scope-counts.generated";
import { scopePath, scopesWithPage } from "@/lib/features/scopes";
import { tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import type {
  FranchiseData,
  LanguageData,
  MetricTitle,
  ReturnRow,
  ReturnsData,
  RuntimeData,
  RuntimeTitle,
  WeekdayData,
} from "@/server/services/year-metrics";
import { FEATURE_MINUTES } from "./definitions";
import { Intro, Thumb, type HeadingLevel } from "./lens-parts";
import extra from "./year-extras.module.css";
import {
  compactMoney,
  focusRing,
  formatMultiple,
  formatRuntime,
  percent,
  textLink,
} from "./year-format";
import styles from "./year.module.css";

/*
 * SPIKE: sample-based sections for the year in review. Each one names its
 * sample under the heading and renders nothing when its data is empty.
 */

/* ───────────── Hits and misses ───────────── */

function ReturnList({
  heading,
  rows,
  tone,
}: {
  heading: string;
  rows: ReturnRow[];
  tone: "hit" | "miss";
}) {
  if (rows.length === 0) return null;
  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold">{heading}</h3>
      <ol className="space-y-3">
        {rows.map((row) => (
          <li key={row.id}>
            <Link
              href={row.href}
              prefetch={false}
              className={cn(
                focusRing,
                "group grid min-h-12 grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3"
              )}
            >
              <Thumb path={row.posterPath} />
              <span className="min-w-0 space-y-0.5">
                <span className="block truncate text-sm font-semibold underline-offset-4 group-hover:underline md:text-base">
                  {row.title}
                </span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {compactMoney.format(row.revenue)} gross, {compactMoney.format(row.budget)} budget
                </span>
              </span>
              <span
                className={cn(
                  tone === "hit" ? styles.rank : styles.total,
                  "text-3xl leading-none tabular-nums md:text-4xl"
                )}
              >
                {formatMultiple(row.multiple)}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function HitsAndMisses({
  returns,
  yearOver,
}: {
  returns: ReturnsData;
  /** A finished year: every film opened long ago, so the three-week rule is not mentioned. */
  yearOver: boolean;
}) {
  if (returns.best.length === 0) return null;
  return (
    <section aria-labelledby="returns-heading" className="space-y-5">
      <Intro id="returns-heading" heading="Hits and misses">
        Worldwide gross divided by production budget, both as reported to TMDB by its contributors;
        budgets there are often estimates. Covers the {returns.sample} films among the year&apos;s
        top grossers and its 100 most popular on TMDB that list a gross and a budget of at least $1
        million each{yearOver ? "" : " and opened at least three weeks ago"}. Marketing is not
        counted, and a film made for streaming shows only its cinema run.
      </Intro>
      <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
        <ReturnList heading="Best returns" rows={returns.best} tone="hit" />
        <ReturnList heading="Weakest returns" rows={returns.worst} tone="miss" />
      </div>
    </section>
  );
}

/* ───────────── Franchise or standalone ───────────── */

function SplitLegend({
  swatch,
  label,
  count,
  examples,
}: {
  swatch: string;
  label: string;
  count: number;
  examples: MetricTitle[];
}) {
  return (
    <li className="space-y-1">
      <p className="flex items-center gap-2 text-sm font-semibold md:text-base">
        <span className={cn(extra.swatch, swatch)} aria-hidden="true" />
        <span>{label}</span>
        <span className={cn(styles.total, "ml-auto text-xl leading-none tabular-nums")}>
          {count}
        </span>
      </p>
      {examples.length > 0 && (
        <ul className="text-sm text-muted-foreground">
          {examples.map((title) => (
            <li key={title.id}>
              <Link href={title.href} prefetch={false} className={textLink}>
                {title.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function FranchiseSplit({ franchises }: { franchises: FranchiseData }) {
  const { sample, inSeries, standalone } = franchises;
  if (sample === 0) return null;
  return (
    <section aria-labelledby="franchise-heading" className="space-y-5">
      <Intro id="franchise-heading" heading="Franchise or standalone">
        Among the {sample} most popular films of the year on TMDB. A film counts as part of a
        franchise when TMDB lists it in a film series, so the first entry of a planned series counts
        too.
      </Intro>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          className={cn(styles.rank, "text-5xl leading-none tabular-nums sm:text-6xl md:text-7xl")}
        >
          {percent(inSeries, sample)}%
        </span>
        <span className="text-sm text-muted-foreground md:text-base">
          of them belong to a film series.
        </span>
      </p>
      <div
        className={cn(extra.split, "max-w-3xl")}
        role="img"
        aria-label={`${inSeries} franchise films and ${standalone} standalone films`}
      >
        {inSeries > 0 && (
          <span
            className={cn(extra.splitPart, extra.seriesA)}
            style={{ "--part": inSeries } as CSSProperties}
          />
        )}
        {standalone > 0 && (
          <span
            className={cn(extra.splitPart, extra.seriesB)}
            style={{ "--part": standalone } as CSSProperties}
          />
        )}
      </div>
      <ul className="grid max-w-3xl gap-x-10 gap-y-5 sm:grid-cols-2">
        <SplitLegend
          swatch={extra.seriesA}
          label="Part of a film series"
          count={inSeries}
          examples={franchises.topInSeries}
        />
        <SplitLegend
          swatch={extra.seriesB}
          label="Standalone"
          count={standalone}
          examples={franchises.topStandalone}
        />
      </ul>
    </section>
  );
}

/* ───────────── Languages ───────────── */

export function LanguageMix({
  languages,
  year,
  level = "h2",
}: {
  languages: LanguageData;
  year: number;
  level?: HeadingLevel;
}) {
  const { sample, rows } = languages;
  if (rows.length === 0) return null;
  const max = Math.max(1, ...rows.map((row) => row.count));
  // A language links to its own page for the year when the snapshot knows it has one.
  const pages = new Map(
    scopesWithPage("language", SCOPE_COUNTS[year]).map((scope) => [
      scope.code,
      scopePath(scope, year),
    ])
  );
  return (
    <section aria-labelledby="language-heading" className="space-y-5">
      <Intro id="language-heading" level={level} heading="Languages on screen">
        Original language of the {sample} most popular films of the year on TMDB, as listed there.
        {pages.size > 0 && " A language opens its own page for the year."}
      </Intro>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          className={cn(styles.rank, "text-5xl leading-none tabular-nums sm:text-6xl md:text-7xl")}
        >
          {languages.nonEnglish}
        </span>
        <span className="text-sm text-muted-foreground md:text-base">
          of {sample} were made in a language other than English. {languages.distinct} languages
          appear in all.
        </span>
      </p>
      <ul className="max-w-3xl space-y-3">
        {rows.map((row) => (
          <li
            key={row.code}
            className="grid grid-cols-[8.5rem_minmax(0,1fr)_2.5rem] items-center gap-3"
          >
            {pages.has(row.code) ? (
              <Link
                href={pages.get(row.code) ?? ""}
                prefetch={false}
                className={cn(textLink, "min-w-0 text-sm font-medium underline")}
              >
                <span className="truncate">{row.name}</span>
                <span className="sr-only"> films of {year}</span>
              </Link>
            ) : (
              <span className="truncate text-sm font-medium">{row.name}</span>
            )}
            <div className={styles.barTrack}>
              <span
                className={styles.barFill}
                style={{ "--share": row.count / max } as CSSProperties}
              />
            </div>
            <span className="text-right text-sm font-semibold tabular-nums">{row.count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────── Longest and shortest ───────────── */

function RuntimeCard({ label, title }: { label: string; title: RuntimeTitle }) {
  const poster = tmdbImage(title.posterPath, "w342");
  return (
    <Link href={title.href} prefetch={false} className={cn(focusRing, "group block space-y-2")}>
      <span className="block text-xs font-medium text-muted-foreground">{label}</span>
      <span className={cn(styles.rank, "block text-4xl leading-none tabular-nums sm:text-5xl")}>
        {formatRuntime(title.minutes)}
      </span>
      <span className="relative block aspect-[2/3] overflow-hidden rounded-lg bg-muted">
        {poster && (
          <Image
            src={poster}
            alt=""
            fill
            sizes="(min-width: 768px) 14rem, 45vw"
            unoptimized
            className="object-cover"
          />
        )}
      </span>
      <span className="block text-sm font-semibold leading-snug underline-offset-4 group-hover:underline line-clamp-2">
        {title.title}
      </span>
    </Link>
  );
}

export function RuntimeExtremes({ runtimes }: { runtimes: RuntimeData }) {
  const { longest, shortest, sample, averageMinutes } = runtimes;
  if (!longest || !shortest) return null;
  return (
    <section aria-labelledby="runtime-heading" className="space-y-5">
      <Intro id="runtime-heading" heading="Longest and shortest">
        Runtimes of the {sample} most popular films of the year on TMDB, as listed there. Every film
        in the sample is feature length, {FEATURE_MINUTES} minutes or more, so the shortest is the
        shortest feature, not a short.
      </Intro>
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-[minmax(0,14rem)_minmax(0,14rem)_minmax(0,1fr)] md:items-end md:gap-x-8">
        <RuntimeCard label="Longest" title={longest} />
        <RuntimeCard label="Shortest" title={shortest} />
        <p className="col-span-2 space-y-2 md:col-span-1 md:pb-8">
          <span className="block text-xs font-medium text-muted-foreground">Average</span>
          <span
            className={cn(styles.total, "block text-5xl leading-none tabular-nums sm:text-6xl")}
          >
            {formatRuntime(averageMinutes)}
          </span>
          <span className="block max-w-xs text-sm text-muted-foreground">
            The longest film runs {formatRuntime(longest.minutes - shortest.minutes)} longer than
            the shortest.
          </span>
        </p>
      </div>
    </section>
  );
}

/* ───────────── Opening day ───────────── */

export function ReleaseWeekdays({ weekdays }: { weekdays: WeekdayData }) {
  const { rows, sample } = weekdays;
  const peak = [...rows].sort((a, b) => b.count - a.count)[0];
  if (!peak || sample === 0) return null;
  return (
    <section aria-labelledby="weekday-heading" className="space-y-5">
      <Intro id="weekday-heading" heading="Opening day">
        The weekday of the primary release date for the {sample} most popular films of the year on
        TMDB, as listed there. That date is usually a film&apos;s first opening in any country, so
        it can fall before the Friday release in the United States.
      </Intro>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={cn(styles.rank, "text-5xl leading-none sm:text-6xl md:text-7xl")}>
          {peak.name}
        </span>
        <span className="text-sm text-muted-foreground tabular-nums md:text-base">
          {peak.count} of {sample} films, {percent(peak.count, sample)}%.
        </span>
      </p>
      <ol className={extra.columns}>
        {rows.map((row) => (
          <li key={row.name} className="space-y-1.5 text-center">
            <span className="sr-only">
              {row.name}: {row.count} films
            </span>
            <span className="block text-sm font-semibold tabular-nums" aria-hidden="true">
              {row.count}
            </span>
            <span className={extra.columnTrack} aria-hidden="true">
              <span
                className={extra.columnFill}
                style={{ "--share": row.count / peak.count } as CSSProperties}
              />
            </span>
            <span className="block text-xs font-medium text-muted-foreground" aria-hidden="true">
              {row.short}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
