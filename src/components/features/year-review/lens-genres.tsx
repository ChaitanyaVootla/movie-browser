import type { CSSProperties } from "react";
import type { MakeupData } from "@/server/services/year-metrics";
import { Expandable } from "./expandable";
import { Intro } from "./lens-parts";
import type { LensDepth } from "./lenses";
import { TitleLinks } from "./poster-tile";
import { FranchiseSplit, LanguageMix, RuntimeExtremes } from "./year-extras";
import { percent } from "./year-format";
import styles from "./year.module.css";

/*
 * SPIKE: /year/[year]/genres. The genre mix with examples, then languages,
 * runtimes, franchises. On the hub (`depth="hub"`) it is the genre bars plus
 * languages; each genre's example films sit in the same list, behind one
 * "Show the top films of each genre" button (expandable.tsx).
 */

export function GenresLens({
  year,
  data,
  depth = "full",
}: {
  year: number;
  data: MakeupData;
  depth?: LensDepth;
}) {
  const hub = depth === "hub";
  const level = hub ? "h3" : "h2";
  const RowHeading = hub ? "h4" : "h3";
  const { genres } = data;
  const max = Math.max(1, ...genres.rows.map((row) => row.count));
  const list = (
    <ol className="grid gap-x-12 gap-y-5 lg:grid-cols-2">
      {genres.rows.map((genre) => (
        <li key={genre.id} className="min-w-0 space-y-1">
          <div className="grid grid-cols-[8.5rem_minmax(0,1fr)_5.5rem] items-center gap-3">
            <RowHeading className="truncate text-sm font-semibold md:text-base">
              {genre.name}
            </RowHeading>
            <div className={styles.barTrack}>
              <span
                className={styles.barFill}
                style={{ "--share": genre.count / max } as CSSProperties}
              />
            </div>
            <p className="text-right text-sm tabular-nums">
              <span className="font-semibold">{genre.count}</span>{" "}
              <span className="text-muted-foreground">
                ({percent(genre.count, genres.sample)}%)
              </span>
            </p>
          </div>
          {/* On the hub the example films wait behind the button under the list. */}
          <TitleLinks
            titles={genre.films.map((film) => ({
              id: film.id,
              title: film.title,
              href: film.href,
            }))}
            rest={hub}
          />
        </li>
      ))}
    </ol>
  );
  return (
    <>
      {genres.rows.length > 0 && (
        <section aria-labelledby="genre-heading" className="space-y-5">
          <Intro id="genre-heading" level={level} heading={`The genre mix of ${year}`}>
            Genres among the {genres.sample} most popular {year} films on TMDB, as tagged there,
            with the three most popular of each. It is a sample of released feature films, not every
            film of the year, and a film can count toward more than one genre.
          </Intro>
          {hub ? (
            <Expandable
              id="genre-list"
              more="Show the top films of each genre"
              less="Hide the films"
            >
              {list}
            </Expandable>
          ) : (
            list
          )}
        </section>
      )}

      <LanguageMix languages={data.languages} year={year} level={level} />
      {!hub && <RuntimeExtremes runtimes={data.runtimes} />}
      {!hub && <FranchiseSplit franchises={data.franchises} />}
    </>
  );
}
