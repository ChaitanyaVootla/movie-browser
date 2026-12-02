import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { SectionHeading } from "@/components/features/layout/section-heading";
import { CountUp } from "@/components/features/stats/count-up";
import { PAGE_PADDING_X } from "@/lib/design";
import { UNIVERSES } from "@/lib/universes";
import { tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import { Link as MorphLink } from "@/lib/view-transitions";
import type { YearHub as YearHubData } from "@/server/services/year-review";
import { FEATURE_MINUTES, FILM_PHRASE, SERIES_PHRASE } from "./definitions";
import { BestLens } from "./lens-best";
import { BoxOfficeLens } from "./lens-box-office";
import { CalendarMonths, CalendarStrip } from "./lens-calendar";
import { CountriesLens } from "./lens-countries";
import type { LensView } from "./lens-data";
import { GenresLens } from "./lens-genres";
import { HubJsonLd } from "./lens-parts";
import { PeopleLens } from "./lens-people";
import { StreamingLens } from "./lens-streaming";
import {
  hubPath,
  isYearOver,
  lensPath,
  lensTransitionName,
  otherYears,
  yearSpan,
  type LensSlug,
} from "./lenses";
import { focusRing, number } from "./year-format";
import chapter from "./year-hub.module.css";
import styles from "./year.module.css";

/*
 * SPIKE: the year-in-review hub, one long page. The numerals, then a section
 * per lens (`<section id="box-office">` and so on): its title, its biggest
 * number, a line of context and its lists.
 *
 * Nothing on the hub sends the reader away to see more. Each list shows a
 * medium cut and a "Show all" button that opens the rest IN PLACE
 * (expandable.tsx): no navigation, no hash change, no scrolling. The one
 * exception is the per-country film lists, which are too heavy for this page
 * and live on the countries lens page; that link says it opens its own page.
 * The lens pages are still what search engines index, so every chapter header
 * carries a quiet "Permalink" to its page.
 *
 * Keeping it light:
 * - Every section body is server-rendered and stays in the HTML, the collapsed
 *   rest included. Sections after the first carry `content-visibility: auto`
 *   (`.chapterDeferred`), so an off-screen section costs no layout or paint,
 *   and a collapsed rest is `display: none`, so its lazy images never load.
 *   Do NOT wrap a body in a client "render when visible" component: a server
 *   element handed to a client component is rendered and shipped anyway
 *   (performance.md 15b).
 * - The one heavy client piece, the globe, mounts from an IntersectionObserver
 *   and pauses its loop off screen (world-section.tsx).
 * - Only the hero stills are `priority`; every other image is lazy.
 */

function LensBody({ slug, hub }: { slug: LensSlug; hub: YearHubData }) {
  const { year } = hub;
  switch (slug) {
    case "box-office":
      return <BoxOfficeLens year={year} data={hub.boxOffice} depth="hub" />;
    case "best":
      return <BestLens year={year} data={hub.best} depth="hub" />;
    case "countries":
      return <CountriesLens year={year} data={hub.countries} depth="hub" />;
    case "people":
      return <PeopleLens year={year} data={hub.people} depth="hub" />;
    case "streaming":
      return <StreamingLens year={year} data={hub.streaming} depth="hub" />;
    case "calendar":
      // The strip, edge to edge (its heading drops to h3 under the chapter's h2), then
      // every month's top films, closed until asked for.
      return (
        <>
          <CalendarStrip
            months={hub.calendar.months}
            yearOver={isYearOver(year)}
            level="h3"
            className=""
          />
          <CalendarMonths months={hub.calendar.months} />
        </>
      );
    case "genres":
      return <GenresLens year={year} data={hub.genres} depth="hub" />;
  }
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/** One lens as a chapter of the hub. */
function Chapter({
  year,
  view,
  index,
  total,
  children,
}: {
  year: number;
  view: LensView;
  index: number;
  total: number;
  children: ReactNode;
}) {
  const titleId = `${view.slug}-title`;
  // The calendar strip runs edge to edge and pads its own heading.
  const bleed = view.slug === "calendar";
  return (
    <section
      id={view.slug}
      data-lens={view.slug}
      aria-labelledby={titleId}
      // The first chapter is on screen at once or nearly; the rest wait.
      className={cn(chapter.chapter, index > 0 && chapter.chapterDeferred)}
    >
      <header className={cn(PAGE_PADDING_X, "space-y-3")}>
        <p className={chapter.chapterMark}>
          <span className={chapter.chapterNumber} aria-hidden="true">
            {twoDigits(index + 1)}
          </span>
          <span className={chapter.chapterCount} aria-hidden="true">
            / {twoDigits(total)}
          </span>
          <span className={chapter.chapterRule} aria-hidden="true" />
          {/* For crawlers and for sharing; deliberately not the way on. */}
          <MorphLink href={lensPath(year, view.slug)} className={cn(chapter.permalink, focusRing)}>
            Permalink<span className="sr-only">: {view.heading}</span>&nbsp;(opens its own page)
          </MorphLink>
        </p>
        <h2
          id={titleId}
          className="w-fit text-2xl font-semibold tracking-tight text-balance sm:text-3xl md:text-4xl"
          style={{ viewTransitionName: lensTransitionName(view.slug, "title") }}
        >
          {view.heading}
        </h2>
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span
            className={styles.chapterFigure}
            style={{ viewTransitionName: lensTransitionName(view.slug, "figure") }}
          >
            {view.figure}
          </span>
          {view.unit && (
            <span className="text-base font-medium text-muted-foreground md:text-lg">
              {view.unit}
            </span>
          )}
        </p>
        <p className="max-w-2xl text-base leading-snug text-foreground/90 md:text-lg">
          {view.context}
        </p>
      </header>

      <div className={cn(!bleed && PAGE_PADDING_X, "mt-10 space-y-12 md:mt-14 md:space-y-16")}>
        {children}
      </div>
    </section>
  );
}

export function YearHub({ hub, views }: { hub: YearHubData; views: LensView[] }) {
  const { year, totals } = hub;
  const busiest = [...hub.calendar.months].sort((a, b) => b.movieCount - a.movieCount)[0];
  const others = otherYears(year);

  return (
    <>
      <HubJsonLd year={year} views={views} />

      <header className={cn(styles.hero, PAGE_PADDING_X, "pt-6 md:pt-8")}>
        <h1>
          {/* The numerals are cut out of stills from the year's most popular films. */}
          <span className={styles.marquee}>
            <span className={styles.wall} aria-hidden="true">
              {hub.heroStills.map((path) => (
                <span key={path} className={styles.wallPoster}>
                  <Image
                    src={`${tmdbImage(path, "w780")}`}
                    alt=""
                    fill
                    priority
                    sizes="24vw"
                    unoptimized
                    className="object-cover"
                  />
                </span>
              ))}
            </span>
            <span className={styles.numerals}>{year}</span>
            {/* Outline twin, drawn from an attribute so the h1 text is not doubled. */}
            <span className={styles.numeralsEdge} aria-hidden="true" data-text={year} />
          </span>
          <span className="mt-4 block text-xl font-semibold tracking-tight md:text-2xl">
            The year in film and TV
          </span>
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
          TMDB lists{" "}
          <span className="font-semibold text-foreground tabular-nums">
            <CountUp value={totals.movies} />
          </span>{" "}
          {FILM_PHRASE} released {yearSpan(year)} and{" "}
          <span className="font-semibold text-foreground tabular-nums">
            <CountUp value={totals.series} />
          </span>{" "}
          {SERIES_PHRASE} that premiered. A feature film here runs {FEATURE_MINUTES} minutes or more
          and has at least one TMDB vote, and a series has one too, so shorts, TV movies, stand-up
          specials, reality and talk shows and entries nobody has rated are left out.
          {/* Finished years only: a running year's newest months have few votes yet. */}
          {busiest &&
            isYearOver(year) &&
            busiest.movieCount > 0 &&
            ` ${busiest.name} has the most films, ${number.format(busiest.movieCount)}.`}{" "}
          Keep scrolling for the year in {views.length} chapters, or jump to one from the bar above.
        </p>
        {others.length > 0 && (
          <p className="mt-1 flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
            <span>Other years:</span>
            {others.map((other, index) => (
              <span key={other} className="inline-flex items-center">
                <MorphLink
                  href={hubPath(other)}
                  // Another year is a cold render of its own: only on a click.
                  prefetch={false}
                  aria-label={`${other} in film and TV`}
                  className={cn(
                    focusRing,
                    "inline-flex min-h-10 min-w-10 items-center justify-center font-semibold text-foreground underline underline-offset-4 tabular-nums"
                  )}
                >
                  {other}
                </MorphLink>
                {index < others.length - 1 && <span aria-hidden="true">,</span>}
              </span>
            ))}
          </p>
        )}
      </header>

      <div className="pt-6 md:pt-10">
        {views.map((view, index) => (
          <Chapter key={view.slug} year={year} view={view} index={index} total={views.length}>
            <LensBody slug={view.slug} hub={hub} />
          </Chapter>
        ))}
      </div>

      <nav aria-label="More to explore" className={cn(PAGE_PADDING_X, "space-y-4 pb-12 pt-6")}>
        <SectionHeading>More to explore</SectionHeading>
        <ul className="grid gap-3 sm:grid-cols-2">
          {UNIVERSES.map((universe) => (
            <li key={universe.slug}>
              <Link
                href={`/universe/${universe.slug}`}
                className="block rounded-xl border border-border bg-card p-4 transition-colors hover:border-white/25 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="block text-lg font-semibold">{universe.name}</span>
                <span className="block text-sm text-muted-foreground">{universe.headline}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
