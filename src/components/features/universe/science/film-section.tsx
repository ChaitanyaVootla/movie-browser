import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PAGE_PADDING_X } from "@/lib/design";
import { formatMonthYear } from "@/lib/release-state";
import type { ScienceUniverse } from "@/lib/universes";
import { formatRuntime, tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import type { FilmData, FilmPerson } from "@/server/services/universes/film";
import { SeenTag } from "../../spotlight/viewer-state";
import styles from "./science.module.css";

/**
 * The film itself: its figures from TMDB, the people who made it and the cast
 * (photos from TMDB, links to their pages), how the science got to the
 * screen, and the sources. Server component, no client JavaScript.
 */

const focusRing =
  "rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

const integer = new Intl.NumberFormat("en-US");

function money(value: number): string {
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  return `$${Math.round(value / 1e5) / 10}M`;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .slice(0, 2)
    .join("");
}

function PersonCard({ person }: { person: FilmPerson }) {
  const photo = tmdbImage(person.profilePath, "w185");
  return (
    <li>
      <Link href={person.href} prefetch={false} className={cn("group block", focusRing)}>
        <span className={styles.face}>
          {photo ? (
            <Image
              src={photo}
              alt=""
              fill
              sizes="(min-width: 1024px) 12rem, 40vw"
              unoptimized
              loading="lazy"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
            />
          ) : (
            <span className={styles.faceInitials} aria-hidden="true">
              {initials(person.name)}
            </span>
          )}
        </span>
        <span className="mt-2 block text-sm font-semibold leading-snug group-hover:underline">
          {person.name}
        </span>
        {person.role && (
          <span className="mt-0.5 block text-xs leading-snug text-muted-foreground line-clamp-2">
            {person.role}
          </span>
        )}
      </Link>
    </li>
  );
}

export function FilmSection({ universe, film }: { universe: ScienceUniverse; film: FilmData }) {
  const poster = tmdbImage(film.posterPath, "w500");
  const director = film.makers.find((m) => m.name === "Christopher Nolan");
  const facts: { label: string; value: string }[] = [];
  if (film.releaseDate) facts.push({ label: "Released", value: formatMonthYear(film.releaseDate) });
  if (film.runtime) facts.push({ label: "Running time", value: formatRuntime(film.runtime) });
  if (director) facts.push({ label: "Directed by", value: director.name });
  if (film.score != null) {
    facts.push({
      label: "TMDB score",
      value: `${film.score.toFixed(1)} from ${integer.format(film.voteCount)} votes`,
    });
  }
  if (film.budget) facts.push({ label: "Budget", value: money(film.budget) });
  if (film.revenue) facts.push({ label: "Box office", value: `${money(film.revenue)} worldwide` });
  const [firstStill, ...moreStills] = universe.stills;

  return (
    <section className={cn(styles.film, PAGE_PADDING_X)} aria-labelledby="film-heading">
      <div className={styles.filmHead}>
        {poster && (
          <Link href={film.href} prefetch={false} className={cn(styles.poster, focusRing)}>
            <Image
              src={poster}
              alt={`${film.title} poster`}
              fill
              sizes="(min-width: 768px) 16rem, 45vw"
              unoptimized
              loading="lazy"
              className="object-cover"
            />
          </Link>
        )}
        <div className="min-w-0 space-y-5">
          <h2 id="film-heading" className={styles.sectionTitle}>
            The film
          </h2>
          <dl className={styles.facts}>
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-xs text-muted-foreground">{fact.label}</dt>
                <dd className="text-sm font-semibold tabular-nums">{fact.value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted-foreground">
            Figures as reported to TMDB. Box office is TMDB&apos;s worldwide gross.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={film.href}
              prefetch={false}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-md bg-white/15 px-4 text-sm font-medium text-white hover:bg-white/25",
                focusRing
              )}
            >
              Open {film.title}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <SeenTag href={film.href} />
          </div>
        </div>
      </div>

      {film.makers.length > 0 && (
        <div className="space-y-4">
          <h3 className={styles.subTitle}>Who made it</h3>
          <ul className={styles.people}>
            {film.makers.map((person) => (
              <PersonCard key={`${person.id}-${person.role}`} person={person} />
            ))}
          </ul>
        </div>
      )}

      <div className={styles.making}>
        {universe.making.map((block, index) => {
          const still = index === 0 ? firstStill : moreStills[index - 1];
          const src = still ? tmdbImage(still.path, "w780") : null;
          return (
            <article key={block.heading} className={styles.makingBlock}>
              {src && still && (
                <div className={styles.makingStill}>
                  <Image src={src} alt={still.alt} fill sizes="(min-width: 1024px) 40vw, 100vw" unoptimized loading="lazy" className="object-cover" />
                </div>
              )}
              <div className="space-y-3">
                <h3 className={styles.subTitle}>{block.heading}</h3>
                {block.body.map((paragraph) => (
                  <p key={paragraph.slice(0, 32)} className="text-sm leading-relaxed text-foreground/85 md:text-base">
                    {paragraph}
                  </p>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      {film.cast.length > 0 && (
        <div className="space-y-4">
          <h3 className={styles.subTitle}>Cast</h3>
          <ul className={styles.people}>
            {film.cast.map((person) => (
              <PersonCard key={person.id} person={person} />
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-3">
        <h3 className={styles.subTitle}>Sources</h3>
        <ul className="max-w-3xl space-y-2 text-sm">
          {universe.sources.map((source) => (
            <li key={source.label}>
              <span className="font-medium">{source.label}.</span>{" "}
              <span className="text-muted-foreground">{source.detail}.</span>
            </li>
          ))}
        </ul>
        <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">
          The model on this page was written from the equations in these papers. It is a
          non-spinning black hole with softened beaming, not the renderer used for the film.
        </p>
      </div>
    </section>
  );
}
