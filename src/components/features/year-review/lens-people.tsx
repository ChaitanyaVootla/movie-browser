import Image from "next/image";
import Link from "next/link";
import { Intro } from "@/components/features/spotlight/intro";
import { tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import type { PeopleData, PersonRow } from "@/server/services/year-metrics";
import { Expandable } from "./expandable";
import { isYearOver, type LensDepth } from "./lenses";
import { focusRing, textLink } from "./year-format";
import styles from "./year.module.css";

/*
 * SPIKE: /year/[year]/people. Busiest actors, and the directors of the same
 * films. On the hub (`depth="hub"`) it is the actors alone, without the film
 * list under each: the top 8 shown, the rest in the same list behind "Show all".
 */

/** Actors shown in the hub section before "Show all". */
const HUB_ACTORS = 8;

function PersonList({
  people,
  compact = false,
  headCount,
}: {
  people: PersonRow[];
  compact?: boolean;
  /** People from this index on are marked `data-rest` (see expandable.tsx). */
  headCount?: number;
}) {
  return (
    <ol
      className={cn(
        "grid grid-cols-2 gap-x-4 gap-y-8",
        compact ? "max-w-5xl sm:grid-cols-4" : "sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
      )}
    >
      {people.map((person, index) => {
        const portrait = tmdbImage(person.profilePath, "h632");
        return (
          <li
            key={person.id}
            className="min-w-0 space-y-2"
            data-rest={headCount !== undefined && index >= headCount ? "" : undefined}
          >
            <Link
              href={person.href}
              prefetch={false}
              className={cn(focusRing, "group block space-y-2")}
            >
              <span className="relative block aspect-[4/5] overflow-hidden rounded-lg bg-muted">
                {portrait && (
                  <Image
                    src={portrait}
                    alt=""
                    fill
                    sizes="(min-width: 1280px) 18vw, (min-width: 640px) 30vw, 45vw"
                    unoptimized
                    className="object-cover"
                  />
                )}
              </span>
              <span className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 text-sm font-semibold leading-snug underline-offset-4 group-hover:underline line-clamp-2 md:text-base">
                  {person.name}
                </span>
                <span className="flex-none text-xs font-medium text-muted-foreground">
                  <span className={cn(styles.rank, "text-3xl leading-none tabular-nums")}>
                    {person.films.length}
                  </span>{" "}
                  {person.films.length === 1 ? "film" : "films"}
                </span>
              </span>
            </Link>
            {!compact && (
              <ul className="text-xs text-muted-foreground">
                {person.films.map((film) => (
                  <li key={film.id}>
                    <Link href={film.href} prefetch={false} className={cn(textLink, "max-w-full")}>
                      <span className="truncate">{film.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function PeopleLens({
  year,
  data,
  depth = "full",
}: {
  year: number;
  data: PeopleData;
  depth?: LensDepth;
}) {
  const hub = depth === "hub";
  const { actors } = data;
  const repeatDirectors = data.directors.filter((person) => person.films.length > 1).length;
  return (
    <>
      <section aria-labelledby="actors-heading" className="space-y-6">
        <Intro
          id="actors-heading"
          level={hub ? "h3" : "h2"}
          heading={`The busiest actors of ${year}`}
        >
          Actors in the first eight billed cast of more than one of the {data.sample} most popular{" "}
          {year} films on TMDB, as credited there. It is a sample of the year, not every film. Ties
          go to whoever was billed higher.{" "}
          {isYearOver(year)
            ? "Voice roles count."
            : "Voice roles count. Films still to open do not."}
        </Intro>
        {actors.length > 0 ? (
          hub && actors.length > HUB_ACTORS ? (
            <Expandable
              id="actors-list"
              more={`Show all ${actors.length} actors`}
              less="Show fewer"
            >
              <PersonList people={actors} compact headCount={HUB_ACTORS} />
            </Expandable>
          ) : (
            <PersonList people={actors} compact={hub} />
          )
        ) : (
          <p className="text-sm text-muted-foreground">
            {isYearOver(year)
              ? "No actor is in more than one of these films."
              : "No actor is in more than one of these films yet."}
          </p>
        )}
      </section>

      {!hub && data.directors.length > 0 && (
        <section aria-labelledby="directors-heading" className="space-y-6">
          <Intro
            id="directors-heading"
            heading={`The directors behind the films of ${year}`}
            lead={
              repeatDirectors > 0
                ? `${repeatDirectors} directed more than one.`
                : "None directed more than one, which is usual: few directors release two films in a year."
            }
          >
            Directors of the same {data.sample} films, ordered by how many of them they directed and
            then by the film&apos;s popularity on TMDB.
          </Intro>
          <PersonList people={data.directors} />
        </section>
      )}
    </>
  );
}
