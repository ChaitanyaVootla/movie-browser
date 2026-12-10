import Image from "next/image";
import Link from "next/link";
import { SITE_URL } from "@/lib/constants";
import { PAGE_PADDING_X } from "@/lib/design";
import { SPOTLIGHT_PATH } from "@/lib/features/paths";
import { dilationFactor, formatFactor } from "@/lib/interstellar/time-dilation";
import { breadcrumbList } from "@/lib/seo/jsonld";
import type { ScienceUniverse } from "@/lib/universes";
import { tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import { getFilmData } from "@/server/services/universes/film";
import { Explorer, type TourStep } from "./explorer";
import { FilmSection } from "./film-section";
import { HoleDrawing } from "./hole-drawing";
import { PlanetClock } from "./planet-clock";
import { ScaleCompare } from "./scale-compare";
import { scienceDisplay, scienceMath } from "./science-fonts";
import styles from "./science.module.css";

/**
 * The Science of Black Holes, ft. Interstellar (`/universe/interstellar`).
 *
 * 1. The explorer: the title page's live black hole, with a seven-step tour,
 *    seven markings and three controls; then the Miller's planet clock and how
 *    big such a hole is.
 * 2. The film: its figures, the people, how the picture was made.
 * 3. Sources, with links, for every number above.
 *
 * Server component. ISR like every universe page: no viewer data, no dynamic
 * APIs. TMDB is ONE cached call (the same one `assertUniverseData` made), no
 * database, no AI. Every sentence and number is in the server HTML; the canvas
 * decorates it.
 */

export async function SciencePage({ universe }: { universe: ScienceUniverse }) {
  const film = await getFilmData(universe);
  // assertUniverseData already refused a page without TMDB data; this is the
  // same cached answer. Throwing keeps a broken page out of the ISR cache.
  if (!film) throw new Error(`universe_data_unavailable: ${universe.slug} film data`);

  const tour: TourStep[] = universe.steps.map((step) => ({
    id: step.id,
    heading: step.heading,
    body: step.body[0] ?? "",
    pose: { elevationDeg: step.pose.elevationDeg, zoom: step.pose.zoom },
  }));
  const { dilation } = universe;
  const factor = formatFactor(dilationFactor(dilation.yearsPerHour));
  const still = tmdbImage(dilation.stillPath, "w1280");

  const jsonLd = [
    breadcrumbList([
      { name: "Home", path: "/" },
      { name: "Spotlight", path: SPOTLIGHT_PATH },
      { name: universe.name },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: universe.name,
      description: universe.description,
      mainEntityOfPage: `${SITE_URL}/universe/${universe.slug}`,
      about: {
        "@type": "Movie",
        name: film.title,
        url: `${SITE_URL}${film.href}`,
        ...(film.releaseDate ? { datePublished: film.releaseDate } : {}),
      },
    },
  ];

  return (
    <div
      className={cn(styles.page, scienceDisplay.variable, scienceMath.variable, "dark text-foreground")}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Explorer
        tour={tour}
        drawing={<HoleDrawing id="is-stage" className={styles.drawingSvg} />}
        heading={
          <h1 id="science-heading" className={styles.title}>
            The Science of Black Holes
            <span className={styles.titleFt}>ft. Interstellar</span>
          </h1>
        }
        foot={<p className={styles.lead}>{universe.hero.lead}</p>}
      />

      <section className={cn(styles.clock, PAGE_PADDING_X)} aria-labelledby="clock-heading">
        <h2 id="clock-heading" className={styles.sectionTitle}>
          One hour there, seven years here
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-foreground/85 md:text-base">
          Time on {dilation.planet} runs <span className={styles.figureInline}>{factor}</span> times
          slower than on Earth. Set a time on either side.
        </p>
        <PlanetClock planet={dilation.planet} yearsPerHour={dilation.yearsPerHour} runtimeMinutes={film.runtime} />
      </section>

      <section className={cn(styles.scale, PAGE_PADDING_X)} aria-labelledby="scale-heading">
        <h2 id="scale-heading" className={styles.sectionTitle}>
          How big is that?
        </h2>
        <ScaleCompare />
      </section>

      <div className={styles.divider}>
        {still && (
          <div className={styles.dividerStill}>
            <Image src={still} alt="" fill sizes="100vw" unoptimized loading="lazy" className="object-cover" />
          </div>
        )}
        <div className={cn(PAGE_PADDING_X, "grid gap-3")}>
          <h2 id="film-heading" className={styles.sectionTitle}>
            The film: {film.title}
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-foreground/85 md:text-base">
            {dilation.body[0]}
          </p>
        </div>
      </div>

      <FilmSection universe={universe} film={film} />

      <section className={cn(styles.sources, PAGE_PADDING_X)} aria-labelledby="sources-heading">
        <h2 id="sources-heading" className={styles.subTitle}>
          Sources
        </h2>
        <ol className="max-w-3xl list-decimal space-y-2 pl-5 text-sm">
          {universe.sources.map((source) => (
            <li key={source.label}>
              {source.url ? (
                <a href={source.url} target="_blank" rel="noopener noreferrer" className="font-medium">
                  {source.label}
                </a>
              ) : (
                <span className="font-medium">{source.label}</span>
              )}
              . <span className="text-muted-foreground">{source.detail}.</span>
            </li>
          ))}
        </ol>
        <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">
          The live model was written from the equations in these papers. It is a black hole that does
          not spin, seen from 30 horizon radii, and it is not the renderer used for the film. The
          spinning shadow, the horizon, the ergosphere and every clock rate are computed from the
          formulas of sources 1 and 3.
        </p>
      </section>

      <p className={cn(PAGE_PADDING_X, "pb-28 md:pb-16")}>
        <Link
          href={SPOTLIGHT_PATH}
          prefetch={false}
          className="inline-flex min-h-10 items-center rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          More in Spotlight
        </Link>
      </p>
    </div>
  );
}
