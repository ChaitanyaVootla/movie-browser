import Image from "next/image";
import Link from "next/link";
import { SITE_URL } from "@/lib/constants";
import { PAGE_PADDING_X } from "@/lib/design";
import { SPOTLIGHT_PATH } from "@/lib/features/paths";
import {
  dilationFactor,
  formatFactor,
  formatSpan,
  HOURS_PER_YEAR,
  planetHoursFor,
} from "@/lib/interstellar/time-dilation";
import { breadcrumbList } from "@/lib/seo/jsonld";
import type { HolePose, ScienceUniverse } from "@/lib/universes";
import { tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import { getFilmData } from "@/server/services/universes/film";
import { OrbitCalculator, PlanetCalculator } from "./dilation-calculator";
import { Equation } from "./equation";
import { FilmSection } from "./film-section";
import { HoleDrawing } from "./hole-drawing";
import { HoleStage, type StepPose } from "./hole-stage";
import { scienceDisplay, scienceMath } from "./science-fonts";
import styles from "./science.module.css";
import {
  BeamingControl,
  ColourControl,
  HeightControl,
  HideDiskControl,
  LoopedControl,
} from "./stage-controls";

/**
 * The Interstellar Spotlight page (`/universe/interstellar`): the title page's
 * live black hole, full-bleed, as the hero and as the figure in a scroll
 * explainer; then time on Miller's planet; then the film.
 *
 * Server component. ISR like every universe page: no viewer data, no dynamic
 * APIs. TMDB is ONE cached call (the same one `assertUniverseData` made), no
 * database, no AI. Every sentence and number is in the server HTML; the canvas
 * and the two calculators decorate it.
 */

const HERO_POSE: HolePose = { elevationDeg: 5, azimuthDeg: 0, rollDeg: -4, zoom: 1 };
/** Romilly's wait aboard the Endurance, in years. */
const ROMILLY_YEARS = 23;

export async function SciencePage({ universe }: { universe: ScienceUniverse }) {
  const film = await getFilmData(universe);
  // assertUniverseData already refused a page without TMDB data; this is the
  // same cached answer. Throwing keeps a broken page out of the ISR cache.
  if (!film) throw new Error(`universe_data_unavailable: ${universe.slug} film data`);

  const steps: StepPose[] = universe.steps.map((step) => ({
    id: step.id,
    pose: step.pose,
    control: step.control,
  }));
  const heightStep = universe.steps.find((step) => step.control === "height");
  const { dilation } = universe;
  const factor = dilationFactor(dilation.yearsPerHour);
  const romilly = formatSpan(planetHoursFor(ROMILLY_YEARS * HOURS_PER_YEAR, dilation.yearsPerHour));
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
      headline: `${universe.name}: ${universe.headline}`,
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

      <HoleStage
        heroPose={HERO_POSE}
        steps={steps}
        initialHeight={heightStep?.pose.elevationDeg ?? HERO_POSE.elevationDeg}
        drawing={<HoleDrawing id="is-stage" className={styles.drawingSvg} />}
        hero={
          <div className={cn(styles.heroInner, PAGE_PADDING_X)}>
            <h1 aria-label={`${universe.name}: ${universe.headline}`}>
              <span className={styles.wordmark} aria-hidden="true">
                {universe.wordmark}
              </span>
            </h1>
            <p className={styles.heroLead}>{universe.hero.lead}</p>
            <p className={styles.hint}>
              <span data-hint="pointer">Move the pointer to orbit the hole. Press and hold to fall in.</span>
              <span data-hint="touch">Drag sideways to orbit the hole.</span>
              <span data-hint="still">Motion is reduced, so the model shows still frames.</span>
            </p>
          </div>
        }
      >
        {universe.steps.map((step) => (
          <article
            key={step.id}
            id={step.id}
            data-hole-step={step.id}
            className={cn(styles.step, PAGE_PADDING_X)}
            aria-labelledby={`${step.id}-heading`}
          >
            <div className={styles.stepCard}>
              <h2 id={`${step.id}-heading`} className={styles.stepTitle}>
                {step.heading}
              </h2>
              {step.body.map((paragraph) => (
                <p key={paragraph.slice(0, 32)} className="text-sm leading-relaxed text-foreground/85 md:text-base">
                  {paragraph}
                </p>
              ))}
              {step.equation && <Equation text={step.equation.text} caption={step.equation.caption} />}
              {step.control === "height" && <HeightControl />}
              {step.control === "beaming" && <BeamingControl />}
              {step.control === "colour" && <ColourControl />}
              {step.control === "hide-disk" && <HideDiskControl />}
              {step.control === "looped" && <LoopedControl />}
            </div>
          </article>
        ))}
      </HoleStage>

      <section className={styles.dilation} aria-labelledby="dilation-heading">
        {still && (
          <div className={styles.dilationStill}>
            <Image src={still} alt="" fill sizes="100vw" unoptimized loading="lazy" className="object-cover" />
          </div>
        )}
        <div className={cn(styles.dilationInner, PAGE_PADDING_X)}>
          <h2 id="dilation-heading" className={styles.sectionTitle}>
            One hour, seven years
          </h2>
          <p className={styles.bigFigure}>
            <span className={cn(styles.bigFigureValue, "tabular-nums")}>{formatFactor(factor)}×</span>
            <span className="text-sm text-foreground/85 md:text-base">
              How many times slower time runs on {dilation.planet} than on Earth, at the film&apos;s
              ratio of one hour to {dilation.yearsPerHour} years.
            </span>
          </p>
          <PlanetCalculator planet={dilation.planet} yearsPerHour={dilation.yearsPerHour} />
          <p className="max-w-2xl text-sm leading-relaxed text-foreground/85 md:text-base">
            Romilly waits {ROMILLY_YEARS} years aboard the Endurance, parked far enough out that its
            clocks keep close to Earth&apos;s. At the film&apos;s ratio that is about {romilly} on
            the planet.
          </p>
          {dilation.body.map((paragraph) => (
            <p key={paragraph.slice(0, 32)} className="max-w-2xl text-sm leading-relaxed text-foreground/85 md:text-base">
              {paragraph}
            </p>
          ))}
          <div className="max-w-xl">
            <OrbitCalculator />
          </div>
        </div>
      </section>

      <FilmSection universe={universe} film={film} />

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
