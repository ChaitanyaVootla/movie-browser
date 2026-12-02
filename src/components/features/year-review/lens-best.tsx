import Link from "next/link";
import { Intro } from "@/components/features/spotlight/intro";
import type { TitleHooks } from "@/lib/features/title-hooks";
import { cn } from "@/lib/utils";
import { VOTE_FLOORS, type BestData, type YearTitle } from "@/server/services/year-review";
import { FEATURE_MINUTES, SERIES_PHRASE } from "./definitions";
import { RankedTitles, Thumb } from "./lens-parts";
import type { LensDepth } from "./lenses";
import { number, textLink } from "./year-format";
import styles from "./year.module.css";

/*
 * SPIKE: /year/[year]/best. Top 20 films, top 20 series, and the top film per
 * genre, all by TMDB user score above a stated vote floor (definitions.ts).
 * Each ranked list opens with its first title large, with our one-liner
 * (`RankedTitles`). On the hub (`depth="hub"`) it is the two ranked lists: the
 * lead and the next 8 shown (one row on desktop), the rest in the same grid
 * behind "Show all".
 */

/** Grid tiles (after the lead card) shown in the hub section before "Show all". */
const HUB_TITLES = 8;
const HUB_GRID = "sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-8 xl:grid-cols-8";

function scoreCaption(title: YearTitle): string | null {
  if (title.score === null) return null;
  return `${title.score.toFixed(1)} from ${number.format(title.votes)} votes`;
}

export function BestLens({
  year,
  data,
  hooks,
  depth = "full",
}: {
  year: number;
  data: BestData;
  /** One-liners for the lead card of each list (lens-hooks.ts `bestHookTitles`). */
  hooks: TitleHooks;
  depth?: LensDepth;
}) {
  const hub = depth === "hub";
  const level = hub ? "h3" : "h2";
  const { films, series } = data;
  const grid = hub ? HUB_GRID : undefined;
  const headCount = hub ? HUB_TITLES : undefined;
  const expand = (id: string, total: number, noun: string) =>
    hub ? { id, more: `Show all ${total} ${noun}`, less: "Show fewer" } : undefined;
  return (
    <>
      <section aria-labelledby="best-films-heading" className="space-y-6">
        <Intro
          id="best-films-heading"
          level={level}
          heading={`The ${films.length || 20} highest-scored films of ${year}`}
        >
          Feature films ({FEATURE_MINUTES} minutes or more) released in {year}, ranked by TMDB user
          score. Only films with at least {number.format(VOTE_FLOORS.film)} votes on TMDB are
          ranked, so a few hundred early fans cannot put a film on top.
        </Intro>
        {films.length > 0 ? (
          <RankedTitles
            titles={films}
            caption={scoreCaption}
            hooks={hooks}
            headCount={headCount}
            expand={expand("best-films-list", films.length, "films")}
            className={grid}
          />
        ) : (
          <p className="text-sm text-muted-foreground">No film has enough votes yet.</p>
        )}
      </section>

      <section aria-labelledby="best-series-heading" className="space-y-6">
        <Intro
          id="best-series-heading"
          level={level}
          heading={`The ${series.length || 20} highest-scored series of ${year}`}
        >
          The {SERIES_PHRASE} that premiered in {year}, ranked by TMDB user score. Only series with
          at least {number.format(VOTE_FLOORS.series)} votes on TMDB are ranked, a lower floor
          because series gather votes more slowly than films.
        </Intro>
        {series.length > 0 ? (
          <RankedTitles
            titles={series}
            caption={scoreCaption}
            hooks={hooks}
            headCount={headCount}
            expand={expand("best-series-list", series.length, "series")}
            className={grid}
          />
        ) : (
          <p className="text-sm text-muted-foreground">No series has enough votes yet.</p>
        )}
      </section>

      {!hub && data.byGenre.length > 0 && (
        <section aria-labelledby="best-genre-heading" className="space-y-5">
          <Intro id="best-genre-heading" heading="The highest-scored film in each genre">
            The {year} film with the highest TMDB user score in each of the {data.byGenre.length}{" "}
            most common genres, with the next two. A film needs at least{" "}
            {number.format(VOTE_FLOORS.genre)} votes on TMDB here, and one film can lead more than
            one genre.
          </Intro>
          <ul className="grid gap-x-10 gap-y-6 md:grid-cols-2">
            {data.byGenre.map((genre) => {
              const [winner, ...others] = genre.films;
              if (!winner) return null;
              return (
                <li
                  key={genre.id}
                  className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-start gap-x-3"
                >
                  <Thumb path={winner.posterPath} />
                  <div className="min-w-0">
                    <h3 className="text-xs font-medium text-muted-foreground">{genre.name}</h3>
                    <Link
                      href={winner.href}
                      prefetch={false}
                      className={cn(textLink, "max-w-full text-base font-semibold text-foreground")}
                    >
                      <span className="truncate">{winner.title}</span>
                    </Link>
                    {others.length > 0 && (
                      <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                        <span>Then</span>
                        {others.map((title) => (
                          <Link
                            key={title.id}
                            href={title.href}
                            prefetch={false}
                            className={cn(textLink, "max-w-full")}
                          >
                            <span className="truncate">
                              {title.title}
                              {title.score !== null && ` (${title.score.toFixed(1)})`}
                            </span>
                          </Link>
                        ))}
                      </p>
                    )}
                  </div>
                  {winner.score !== null && (
                    <span className={cn(styles.rank, "text-4xl leading-none tabular-nums")}>
                      {winner.score.toFixed(1)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
