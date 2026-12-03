import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Intro, type HeadingLevel } from "@/components/features/spotlight/intro";
import { PAGE_PADDING_X } from "@/lib/design";
import { NO_HOOKS, hookFor, type TitleHooks } from "@/lib/features/title-hooks";
import { tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import type { CalendarData, YearMonth, YearTitle } from "@/server/services/year-review";
import { FILM_PHRASE, FILM_SENTENCE } from "./definitions";
import { Expandable } from "./expandable";
import { TitleArtMark } from "@/components/features/spotlight/viewer-state";
import { PosterGrid } from "./lens-parts";
import { isYearOver } from "./lenses";
import { ReleaseWeekdays } from "./year-extras";
import { focusRing, formatDay, number } from "./year-format";
import styles from "./year.module.css";

/*
 * SPIKE: /year/[year]/calendar. The film strip (one frame per month), then
 * every month opened up to its six films with the most TMDB votes, the opening-day chart and,
 * while the year is still running, what is still to come. The hub section is the strip (`CalendarStrip` with
 * `level="h3"`) and, behind one "Show the top films of every month" button,
 * the same twelve month blocks (`CalendarMonths`).
 */

function monthAnchor(month: YearMonth): string {
  return month.name.toLowerCase();
}

function dateCaption(title: YearTitle): string | null {
  return formatDay(title.date) ?? "Date to be announced";
}

/** Full-bleed: the strip runs edge to edge, so it sits outside the padded column. */
export function CalendarStrip({
  months,
  yearOver,
  level = "h2",
  className = "mt-10 md:mt-14",
  caption,
  unit = "feature films",
  hooks = NO_HOOKS,
}: {
  months: YearMonth[];
  /** A finished year has no month still running. */
  yearOver: boolean;
  level?: HeadingLevel;
  className?: string;
  /**
   * What the strip shows, in place of the year review's sentence. Required
   * whenever `movieCount` is not every film of the month (the country and
   * language pages count a sample), together with `unit`.
   */
  caption?: ReactNode;
  /** What a frame's number counts, under the number. */
  unit?: string;
  /** One-liners for each month's top film (lens-hooks.ts `calendarHookTitles`). */
  hooks?: TitleHooks;
}) {
  const maxMonth = Math.max(1, ...months.map((month) => month.movieCount));
  return (
    <section aria-labelledby="months-heading" className={cn(styles.stripSection, className)}>
      <div className={styles.stripSticky}>
        <div className={cn(PAGE_PADDING_X, "mb-4")}>
          <Intro id="months-heading" level={level} heading="The year on one strip">
            {caption ?? (
              <>
                For each month, the film with the most TMDB votes, the series with the most that
                premiered beside it, and the number of {FILM_PHRASE} TMDB lists as released in it.{" "}
                {FILM_SENTENCE}
                {yearOver
                  ? ""
                  : " The newest months will rise as films gather their first votes, and a month still running is ordered by TMDB popularity."}
              </>
            )}
          </Intro>
        </div>
        <div className={styles.stripViewport}>
          <ol className={styles.strip}>
            {months.map((month) => {
              const top = month.films[0];
              const hook = hookFor(hooks, top);
              const poster = tmdbImage(top?.posterPath ?? null, "w500");
              return (
                <li
                  key={month.index}
                  className={styles.frame}
                  style={{ "--level": month.movieCount / maxMonth } as CSSProperties}
                >
                  <div className={styles.frameArt}>
                    {poster && (
                      <Image
                        src={poster}
                        alt=""
                        fill
                        sizes="304px"
                        unoptimized
                        className="object-cover"
                      />
                    )}
                    {top && <TitleArtMark href={top.href} variant="thumb" />}
                    <div className={styles.frameShade} />
                    <span className={styles.frameMonth}>{month.short}</span>
                    <p className={cn(styles.frameCount, "text-white")}>
                      <span
                        className={cn(
                          styles.display,
                          "block text-2xl font-extrabold leading-none tabular-nums"
                        )}
                      >
                        {number.format(month.movieCount)}
                      </span>
                      <span className="text-xs font-medium text-white/75">{unit}</span>
                    </p>
                    <span className={styles.frameLevel} aria-hidden="true" />
                  </div>
                  <div className="p-3">
                    {top ? (
                      <>
                        <p className="text-sm font-semibold leading-snug">
                          <Link
                            href={top.href}
                            prefetch={false}
                            className={cn(
                              focusRing,
                              "inline-flex min-h-10 items-center underline-offset-4 hover:underline"
                            )}
                          >
                            {top.title}
                          </Link>
                        </p>
                        {hook && (
                          <p
                            className="text-xs leading-snug text-muted-foreground line-clamp-2"
                            data-hook=""
                          >
                            {hook}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="flex min-h-10 items-center text-sm text-muted-foreground">
                        No releases yet
                      </p>
                    )}
                    {month.topSeries && (
                      <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                        <span className="flex-none">Series:</span>
                        <Link
                          href={month.topSeries.href}
                          prefetch={false}
                          className={cn(
                            focusRing,
                            "inline-flex min-h-10 min-w-0 items-center text-foreground/85 underline-offset-4 hover:underline"
                          )}
                        >
                          <span className="truncate">{month.topSeries.title}</span>
                        </Link>
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** Every month opened up: its name, its film count and its six films with the most TMDB votes. */
function MonthBlocks({
  months,
  heading: Heading = "h3",
  rest = false,
}: {
  months: YearMonth[];
  heading?: "h3" | "h4";
  /** Mark the whole block `data-rest`: hidden until the Expandable around it opens. */
  rest?: boolean;
}) {
  return (
    <div className="space-y-10" data-rest={rest ? "" : undefined}>
      {months.map((month) => (
        <section
          key={month.index}
          id={monthAnchor(month)}
          aria-labelledby={`${monthAnchor(month)}-heading`}
          className={cn(styles.anchor, "space-y-4")}
        >
          <Heading
            id={`${monthAnchor(month)}-heading`}
            className="flex flex-wrap items-baseline gap-x-3"
          >
            <span className={cn(styles.total, "text-4xl leading-none uppercase sm:text-5xl")}>
              {month.name}
            </span>
            <span className="text-sm font-medium text-muted-foreground tabular-nums">
              {number.format(month.movieCount)} films
            </span>
          </Heading>
          {month.films.length > 0 ? (
            <PosterGrid
              titles={month.films}
              caption={dateCaption}
              className="grid-cols-3 gap-x-3 sm:grid-cols-6 md:grid-cols-6 lg:grid-cols-6 xl:grid-cols-6"
            />
          ) : (
            <p className="text-sm text-muted-foreground">No releases yet.</p>
          )}
        </section>
      ))}
    </div>
  );
}

/**
 * The hub's month blocks: all twelve are in the HTML, closed, under the strip.
 * The strip runs edge to edge, so this pads itself.
 */
export function CalendarMonths({ months }: { months: YearMonth[] }) {
  return (
    <Expandable
      id="month-list"
      more="Show the top films of every month"
      less="Hide the months"
      className={PAGE_PADDING_X}
    >
      <MonthBlocks months={months} heading="h4" rest />
    </Expandable>
  );
}

export function CalendarLens({ year, data }: { year: number; data: CalendarData }) {
  const { months, upcoming } = data;
  return (
    <>
      <section aria-labelledby="by-month-heading" className="space-y-6">
        <Intro id="by-month-heading" heading={`${year}, month by month`}>
          The six films released in each month with the most votes on TMDB, with the day they opened
          and the number of {FILM_PHRASE} TMDB lists for the month.{" "}
          {isYearOver(year)
            ? "Each month is ordered by votes on TMDB."
            : "A finished month is ordered by votes on TMDB and a month still running by TMDB popularity."}{" "}
          {FILM_SENTENCE}
          {isYearOver(year)
            ? ""
            : " The newest months will rise as films gather their first votes."}
        </Intro>
        <ul className="flex flex-wrap gap-2" aria-label="Jump to a month">
          {months.map((month) => (
            <li key={month.index}>
              <a
                href={`#${monthAnchor(month)}`}
                className={cn(styles.pill, focusRing, "rounded-full")}
              >
                {month.short}
              </a>
            </li>
          ))}
        </ul>
        <MonthBlocks months={months} />
      </section>

      <ReleaseWeekdays weekdays={data.weekdays} />

      {/* Only a year still running has anything to come (getUpcoming returns none otherwise). */}
      {!isYearOver(year) && upcoming.length > 0 && (
        <section aria-labelledby="coming-heading" className="space-y-6">
          <Intro id="coming-heading" heading={`Still to come in ${year}`}>
            The {upcoming.length} films with a release date between today and the end of {year} that
            are most popular on TMDB. Dates can move.
          </Intro>
          <PosterGrid titles={upcoming} caption={dateCaption} />
        </section>
      )}
    </>
  );
}
