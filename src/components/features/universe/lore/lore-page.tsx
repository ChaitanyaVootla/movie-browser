import { Cinzel, Cinzel_Decorative, EB_Garamond } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { SITE_URL } from "@/lib/constants";
import { PAGE_PADDING_X } from "@/lib/design";
import { hookFor } from "@/lib/features/title-hooks";
import { loreHookTitles } from "@/lib/features/universe-hooks";
import { breadcrumbList } from "@/lib/seo/jsonld";
import { UNIVERSES, type LoreUniverse } from "@/lib/universes";
import { formatRuntime, tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import { getTitleHooks } from "@/server/services/title-hooks";
import { hydrateEntries, hydratePeople, resolveStills } from "@/server/services/universes/hydrate";
import { SeenCount, TitleArtMark } from "../../spotlight/viewer-state";
import { ShareButton } from "../share-button";
import styles from "./lore.module.css";
import { Ring3D } from "./ring-3d";

const displayFace = Cinzel({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-lore-display",
});

/*
 * The title card: Cinzel Decorative (SIL OFL 1.1, Natanael Gama; licence text at
 * github.com/google/fonts/blob/main/ofl/cinzeldecorative/OFL.txt). Flared roman
 * capitals with calligraphic swashes, the feel of the film trilogy's title card
 * without copying its artwork or using a personal-use-only lookalike face.
 * `preload: false`: the universe route declares every universe page's faces, so a
 * preload would also be sent on the Dune and Doomsday pages, which never use it.
 */
const titleFace = Cinzel_Decorative({
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
  variable: "--font-lore-title",
});

const textFace = EB_Garamond({
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-lore",
});

const number = new Intl.NumberFormat("en-US");

const focusRing =
  "rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

/**
 * The year counter is an animated integer custom property, scrubbed by the same
 * scroll timeline as the scenes. Its keyframes depend on the data (one stop per
 * scene), so they are generated here; everything in it is a number.
 */
function yearCounterCss(yearsPerScene: number[]): string {
  const total = yearsPerScene.length;
  let running = 0;
  const stops = yearsPerScene.map((years, index) => {
    const stop = `${((index / total) * 100).toFixed(3)}% { --ring-year: ${running}; }`;
    running += years;
    return stop;
  });
  stops.push(`100% { --ring-year: ${running}; }`);
  return [
    `@property --ring-year { syntax: "<integer>"; inherits: true; initial-value: 0; }`,
    `@keyframes ring-years { ${stops.join(" ")} }`,
    `@supports (animation-timeline: view()) { @media (prefers-reduced-motion: no-preference) {`,
    `.ring-journey-stage { animation: ring-years linear both; animation-timeline: --ring-journey; animation-range: contain 0% contain 100%; }`,
    `} }`,
  ].join("\n");
}

export async function LorePage({ universe }: { universe: LoreUniverse }) {
  const entries = await hydrateEntries(universe);
  const [people, stills, hooks] = await Promise.all([
    hydratePeople([
      ...universe.recasts.flatMap((role) => role.actors),
      ...Object.values(universe.details ?? {}).flatMap((detail) => detail.playedBy),
    ]),
    resolveStills(
      entries,
      universe.journey.map((scene) => scene.still)
    ),
    // AI one-liners for the story-order poster grid: read-only, fails open.
    getTitleHooks(loreHookTitles(entries)),
  ]);
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  const inStoryOrder = [...entries].sort((a, b) => a.storyOrder - b.storyOrder);
  const others = UNIVERSES.filter((other) => other.slug !== universe.slug);

  const scenes = universe.journey;
  const totalYears = scenes.reduce((sum, scene) => sum + scene.years, 0);
  const filmsShare = universe.scale.filmsYears / totalYears;
  const held = scenes.filter((scene) => scene.years > 0);
  const [firstWord, ...restWords] = universe.subject.split(" ");

  const jsonLd = [
    breadcrumbList([{ name: "Home", path: "/" }, { name: "Universes" }, { name: universe.name }]),
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: `${universe.name}: ${universe.headline}`,
      description: universe.description,
      mainEntityOfPage: `${SITE_URL}/universe/${universe.slug}`,
      about: inStoryOrder.map((entry) => ({
        "@type": entry.mediaType === "movie" ? "Movie" : "TVSeries",
        name: entry.displayTitle,
        url: `${SITE_URL}${entry.href}`,
      })),
    },
  ];

  return (
    <div
      className={cn(
        styles.page,
        displayFace.variable,
        titleFace.variable,
        textFace.variable,
        "dark text-foreground"
      )}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <style
        dangerouslySetInnerHTML={{ __html: yearCounterCss(scenes.map((scene) => scene.years)) }}
      />

      <header className={cn(styles.hero, PAGE_PADDING_X)} data-hero-root>
        <div className="space-y-6 pt-10 md:space-y-8 md:pt-16">
          {/* "The One Ring", with the ring itself standing in for the O. */}
          <h1 aria-label={`${universe.subject}: ${universe.headline}`}>
            <span className={styles.lockup} aria-hidden="true">
              <span className={styles.lockupLine}>{firstWord}</span>
              <span className={styles.lockupLine}>
                <span className={styles.letterO}>
                  <span className={cn(styles.band, styles.letterOBand)} />
                  <Ring3D />
                </span>
                {(restWords[0] ?? "").slice(1)}
              </span>
              <span className={styles.lockupLine}>{restWords.slice(1).join(" ")}</span>
            </span>
          </h1>
          <p className={styles.tagline}>{universe.tagline}</p>
          <div className="space-y-3">
            <div className={styles.scrollCue} aria-hidden="true" />
            <a
              href="#to-scale"
              className={cn(
                focusRing,
                "text-xs font-medium text-white/60 underline-offset-4 hover:underline"
              )}
            >
              Skip to the summary
            </a>
          </div>
        </div>
      </header>

      <section
        aria-label={`${universe.subject}, bearer by bearer`}
        className={styles.journey}
        style={{ "--n": scenes.length } as CSSProperties}
      >
        <div
          className={cn(styles.stage, "ring-journey-stage")}
          style={{ "--total": totalYears, "--films": filmsShare } as CSSProperties}
        >
          <div className={styles.hud} aria-hidden="true">
            <p className={cn(styles.display, "text-sm tracking-[0.18em] text-white/80 uppercase")}>
              Year <span className={cn(styles.yearCount, "tabular-nums text-white")} /> of the Ring
            </p>
            <div className={styles.hudTrack}>
              <span className={styles.hudFilms} />
              <span className={styles.hudMarker} />
            </div>
          </div>

          <ol>
            {scenes.map((scene, index) => {
              const detail = universe.details?.[scene.id];
              const still = tmdbImage(
                detail?.stillPath ??
                  stills.get(`${scene.still.entryKey}:${scene.still.index}`) ??
                  null,
                "w1280"
              );
              return (
                <li
                  key={scene.id}
                  id={scene.id}
                  className={styles.scene}
                  style={{ "--i": index } as CSSProperties}
                >
                  <div className={styles.still}>
                    <div className={styles.stillArt}>
                      {still && (
                        <Image
                          src={still}
                          alt=""
                          fill
                          sizes="100vw"
                          unoptimized
                          priority={index === 0}
                          className="object-cover"
                        />
                      )}
                    </div>
                    <div className={styles.shade} />
                  </div>
                  <span className={cn(styles.band, styles.portalRing)} aria-hidden="true" />
                  <p className={cn(styles.tag, styles.bearer)} aria-hidden="true">
                    {scene.bearer}
                  </p>

                  <div className={styles.copy}>
                    <h2 className={styles.bearer}>{scene.bearer}</h2>
                    <p>
                      <span className={cn(styles.figure, "block")}>{scene.figure}</span>
                      <span className={cn(styles.unit, "block")}>{scene.unit}</span>
                    </p>
                    <p className={styles.when}>{scene.when}</p>
                    <p className={styles.line}>{scene.line}</p>
                    {detail && detail.facts.length > 0 && (
                      <dl className={styles.facts}>
                        {detail.facts.map((fact) => (
                          <div key={fact.label} className={styles.fact}>
                            <dt className={styles.factLabel}>{fact.label}</dt>
                            <dd className={styles.factValue}>{fact.value}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {detail && detail.playedBy.length > 0 && (
                      <ul className={styles.players}>
                        {detail.playedBy.map((actor) => {
                          const person = people.get(actor.personId);
                          const portrait = tmdbImage(person?.profilePath ?? null, "w185");
                          return (
                            <li key={actor.personId}>
                              <Link
                                href={person?.href ?? "#"}
                                prefetch={false}
                                className={cn(focusRing, styles.player, "group")}
                              >
                                <span className={styles.avatar}>
                                  {portrait && (
                                    <Image
                                      src={portrait}
                                      alt=""
                                      fill
                                      sizes="44px"
                                      unoptimized
                                      className="object-cover"
                                    />
                                  )}
                                </span>
                                <span>
                                  <span className="block text-sm font-semibold text-white underline-offset-4 group-hover:underline">
                                    {person?.name ?? actor.name}
                                  </span>
                                  <span className="block text-xs text-white/65">{actor.note}</span>
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    <ul className={styles.watch}>
                      {scene.watch.map(({ entryKey, note }) => {
                        const entry = byKey.get(entryKey);
                        if (!entry) return null;
                        return (
                          <li key={entryKey}>
                            <Link
                              href={entry.href}
                              prefetch={false}
                              className={cn(
                                styles.watchLink,
                                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                              )}
                            >
                              <span>
                                {entry.displayTitle.replace(/^The Lord of the Rings: /, "")}{" "}
                                <span className={styles.watchNote}>
                                  ({entry.releaseYear}), {note}
                                </span>
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <div className={cn(PAGE_PADDING_X, "space-y-20 pb-12 pt-20 md:space-y-28 md:pt-28")}>
        <section id="to-scale" aria-labelledby="scale-heading" className="scroll-mt-24 space-y-8">
          <div className="space-y-3">
            <h2 id="scale-heading" className={styles.sectionTitle}>
              About {number.format(totalYears)} years, to scale
            </h2>
            <p
              className={cn(
                styles.serif,
                "max-w-2xl text-xl leading-snug text-white/85 md:text-2xl"
              )}
            >
              {universe.scale.caption}
            </p>
          </div>

          <div style={{ "--films": filmsShare } as CSSProperties}>
            <div
              className={styles.scaleBar}
              role="img"
              aria-label="Who held the Ring, by share of its existence"
            >
              {held.map((scene) => (
                <div
                  key={scene.id}
                  className={styles.scaleSegment}
                  data-kind={scene.bearer === "No one" ? "lost" : "held"}
                  style={{ flexGrow: scene.years }}
                  title={`${scene.bearer}: ${number.format(scene.years)} years`}
                >
                  {scene.years / totalYears > 0.08 && (
                    <span className={styles.scaleLabel}>
                      <span className="block truncate">
                        {scene.bearer === "No one" ? "The riverbed" : scene.bearer}
                      </span>
                      <span className="block tabular-nums opacity-80">
                        {number.format(scene.years)}
                      </span>
                    </span>
                  )}
                </div>
              ))}
            </div>
            <div className={styles.filmsBracket} aria-hidden="true" />
            <p className="mt-2 text-right text-xs font-medium text-white/70">
              The films: the last {universe.scale.filmsYears} years
            </p>
          </div>

          <ol className="grid gap-x-10 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {held.map((scene) => (
              <li key={scene.id} className="flex items-baseline gap-3">
                <span
                  className={cn(styles.swatch, "translate-y-px")}
                  data-kind={scene.bearer === "No one" ? "lost" : "held"}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  <a
                    href={`#${scene.id}`}
                    className={cn(focusRing, "underline-offset-4 hover:underline")}
                  >
                    {scene.bearer === "No one" ? "Lost in the river" : scene.bearer}
                  </a>
                </span>
                <span className="text-sm font-semibold tabular-nums">
                  {number.format(scene.years)}
                  <span className="pl-2 font-normal text-white/60">
                    {((scene.years / totalYears) * 100).toFixed(
                      scene.years / totalYears < 0.01 ? 2 : 1
                    )}
                    %
                  </span>
                </span>
              </li>
            ))}
          </ol>

          <p className="max-w-2xl text-xs leading-relaxed text-white/60">
            Tolkien dates the forging of the Ring and its finding in the river only as approximate,
            so the three long spans are good to within a few years. The short ones are exact.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <ShareButton
              title={`${universe.subject}: ${universe.headline}`}
              text={universe.shareText}
              path={`/universe/${universe.slug}`}
              className={styles.shareButton}
            />
            <p className={cn(styles.serif, "max-w-md text-lg italic text-white/70")}>
              {universe.shareText}
            </p>
          </div>
        </section>

        <section aria-labelledby="all-heading" className="space-y-8">
          <div className="space-y-2">
            <h2 id="all-heading" className={styles.sectionTitle}>
              On screen, in story order
            </h2>
            <SeenCount
              hrefs={inStoryOrder.map((entry) => entry.href)}
              className="block text-sm font-medium"
            />
          </div>
          <ol className={styles.storyGrid}>
            {inStoryOrder.map((entry) => {
              const poster = tmdbImage(entry.posterPath, "w342");
              const hook = hookFor(hooks, { id: entry.tmdbId, mediaType: entry.mediaType });
              return (
                <li key={entry.key}>
                  <Link
                    href={entry.href}
                    prefetch={false}
                    className={cn(focusRing, styles.storyCard, "group")}
                  >
                    <span className={cn(styles.storyPoster, "relative block aspect-[2/3] overflow-hidden rounded-lg bg-muted")}>
                      {poster && (
                        <Image
                          src={poster}
                          alt=""
                          fill
                          sizes="(min-width: 1024px) 8rem, (min-width: 640px) 30vw, 45vw"
                          unoptimized
                          className="object-cover"
                        />
                      )}
                      <TitleArtMark href={entry.href} />
                    </span>
                    <span className={cn(styles.when, "block")}>{entry.storyDate}</span>
                    <span className="block text-sm font-semibold leading-snug underline-offset-4 group-hover:underline">
                      {entry.displayTitle}
                    </span>
                    <span className="block text-xs font-medium text-muted-foreground">
                      {entry.releaseYear}
                      {entry.runtime !== null && `, ${formatRuntime(entry.runtime)}`}
                      {entry.seasons !== null &&
                        `, ${entry.seasons} ${entry.seasons === 1 ? "season" : "seasons"}`}
                    </span>
                    {hook && (
                      // No `block` here: it would cancel line-clamp's display.
                      <span
                        className="text-sm leading-snug text-muted-foreground line-clamp-3"
                        data-hook=""
                      >
                        {hook}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>

        <section aria-labelledby="recast-heading" className="space-y-6">
          <div className="space-y-3">
            <h2 id="recast-heading" className={styles.sectionTitle}>
              One role, two faces
            </h2>
            <p className={cn(styles.serif, "max-w-2xl text-xl leading-snug text-white/85")}>
              The series and the films sit thousands of years apart, so whoever lives through both
              is played twice.
            </p>
          </div>
          <div className={cn(styles.recastGrid, "grid gap-x-10 md:grid-cols-3")}>
            {universe.recasts.map((role) => (
              <div key={role.character} className={cn(styles.rule, styles.recast, "py-6")}>
                <div className="space-y-1">
                  <h3 className={cn(styles.display, "text-xl tracking-[0.08em] uppercase")}>
                    {role.character}
                  </h3>
                  <p className="text-sm text-muted-foreground">{role.note}</p>
                </div>
                <ul className={styles.recastFaces}>
                  {role.actors.map((actor) => {
                    const person = people.get(actor.personId);
                    const entry = byKey.get(actor.entryKey);
                    const portrait = tmdbImage(person?.profilePath ?? null, "w342");
                    return (
                      <li key={actor.personId} className="space-y-2">
                        <Link
                          href={person?.href ?? "#"}
                          prefetch={false}
                          tabIndex={-1}
                          aria-hidden="true"
                          className={cn(styles.portrait, "block rounded-lg")}
                        >
                          {portrait && (
                            <Image
                              src={portrait}
                              alt=""
                              fill
                              sizes="11rem"
                              unoptimized
                              className="object-cover"
                            />
                          )}
                        </Link>
                        <p className="text-sm font-semibold">
                          <Link
                            href={person?.href ?? "#"}
                            prefetch={false}
                            className={cn(focusRing, "underline-offset-4 hover:underline")}
                          >
                            {person?.name ?? actor.name}
                          </Link>
                        </p>
                        {entry && (
                          <p className="text-xs text-muted-foreground">
                            in{" "}
                            <Link
                              href={entry.href}
                              prefetch={false}
                              className={cn(focusRing, styles.inkLink)}
                            >
                              {entry.displayTitle.replace(/^The Lord of the Rings: /, "")}
                            </Link>
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <nav aria-label="More to explore" className="space-y-6">
          <h2 className={styles.sectionTitle}>More to explore</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((other) => (
              <li key={other.slug}>
                <Link
                  href={`/universe/${other.slug}`}
                  className="block rounded-xl border border-border bg-card p-4 transition-colors hover:border-white/25 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="block text-lg font-semibold">{other.name}</span>
                  <span className="block text-sm text-muted-foreground">{other.headline}</span>
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/year/2026"
                className="block rounded-xl border border-border bg-card p-4 transition-colors hover:border-white/25 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="block text-lg font-semibold">2026 in film and TV</span>
                <span className="block text-sm text-muted-foreground">
                  The year, month by month
                </span>
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}
