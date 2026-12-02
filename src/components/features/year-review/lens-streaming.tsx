import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type { StreamingData, YearTitle } from "@/server/services/year-review";
import { SERIES_SENTENCE } from "./definitions";
import { Expandable } from "./expandable";
import { Intro, PosterGrid } from "./lens-parts";
import type { LensDepth } from "./lenses";
import { focusRing, formatDay, number } from "./year-format";
import styles from "./year.module.css";

/*
 * SPIKE: /year/[year]/streaming. New series per service (scripted series and
 * miniseries that list the service as a network on TMDB), with the eight most
 * popular on TMDB of each. On the hub (`depth="hub"`) each service is one block: its
 * count, its bar and its four most popular series, with the rest of its eight
 * in the same grid behind "Show all".
 */

/** Series shown per service in the hub section before "Show all". */
const HUB_SERIES = 4;
const HUB_GRID =
  "grid-cols-4 gap-x-3 gap-y-4 sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-4";

function anchorFor(name: string): string {
  return name
    .toLowerCase()
    .replace(/\+/g, " plus")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function premiereCaption(title: YearTitle): string | null {
  const day = formatDay(title.date);
  const score = title.score !== null ? `TMDB ${title.score.toFixed(1)}` : null;
  if (day && score) return `${day}, ${score}`;
  return day ?? score;
}

export function StreamingLens({
  year,
  data,
  depth = "full",
}: {
  year: number;
  data: StreamingData;
  depth?: LensDepth;
}) {
  const { streamers } = data;
  if (streamers.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No new series for {year} are listed on TMDB yet.
      </p>
    );
  }
  const max = Math.max(1, ...streamers.map((row) => row.seriesCount));

  if (depth === "hub") {
    return (
      <section aria-labelledby="services-heading" className="space-y-6">
        <Intro id="services-heading" level="h3" heading="Service by service">
          Series that premiered in {year} and list the service as a network on TMDB, with the most
          popular on TMDB from each. {SERIES_SENTENCE}
        </Intro>
        <ol className="grid gap-x-10 gap-y-10 md:grid-cols-2 xl:grid-cols-3">
          {streamers.map((row) => (
            <li key={row.id} className="min-w-0 space-y-4">
              <div className="space-y-2">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-base font-semibold md:text-lg">{row.name}</span>
                  <span className="flex flex-none items-baseline gap-1.5">
                    <span className={cn(styles.total, "text-3xl tabular-nums")}>
                      {number.format(row.seriesCount)}
                    </span>
                    <span className="text-xs text-muted-foreground">new series</span>
                  </span>
                </p>
                <span className={cn(styles.barTrack, "block")}>
                  <span
                    className={styles.barFill}
                    style={{ "--share": row.seriesCount / max } as CSSProperties}
                  />
                </span>
              </div>
              {row.series.length > HUB_SERIES ? (
                <Expandable
                  id={`service-${row.id}-series`}
                  more={`Show all ${row.series.length} on ${row.name}`}
                  less="Show fewer"
                >
                  <PosterGrid
                    titles={row.series}
                    caption={premiereCaption}
                    headCount={HUB_SERIES}
                    className={HUB_GRID}
                  />
                </Expandable>
              ) : (
                <PosterGrid titles={row.series} caption={premiereCaption} className={HUB_GRID} />
              )}
            </li>
          ))}
        </ol>
      </section>
    );
  }

  return (
    <>
      <section aria-labelledby="services-heading" className="space-y-5">
        <Intro id="services-heading" heading={`New series in ${year}, service by service`}>
          Series that premiered in {year} and list the service as a network on TMDB. Licensed and
          co-produced series are included. {SERIES_SENTENCE}
        </Intro>
        <ol className="max-w-3xl space-y-2">
          {streamers.map((row) => (
            <li key={row.id}>
              <a
                href={`#${anchorFor(row.name)}`}
                className={cn(
                  focusRing,
                  "group grid min-h-11 grid-cols-[7rem_minmax(0,1fr)_3.5rem] items-center gap-3"
                )}
              >
                <span className="truncate text-sm font-semibold underline-offset-4 group-hover:underline md:text-base">
                  {row.name}
                </span>
                <span className={cn(styles.barTrack, "block")}>
                  <span
                    className={styles.barFill}
                    style={{ "--share": row.seriesCount / max } as CSSProperties}
                  />
                </span>
                <span className={cn(styles.total, "text-right text-xl leading-none tabular-nums")}>
                  {number.format(row.seriesCount)}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      {streamers.map((row) => {
        const id = anchorFor(row.name);
        return (
          <section
            key={row.id}
            id={id}
            aria-labelledby={`${id}-heading`}
            className={cn(styles.anchor, "space-y-6")}
          >
            <Intro id={`${id}-heading`} heading={`New on ${row.name} in ${year}`}>
              The {row.series.length} most popular on TMDB of the {number.format(row.seriesCount)}{" "}
              series TMDB lists as premiering on {row.name} in {year}, with the premiere date.
            </Intro>
            <PosterGrid
              titles={row.series}
              caption={premiereCaption}
              ranked
              className="sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-8 xl:grid-cols-8"
            />
          </section>
        );
      })}
    </>
  );
}
