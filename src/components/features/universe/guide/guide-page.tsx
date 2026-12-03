import { Gruppo } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { SITE_URL } from "@/lib/constants";
import { PAGE_PADDING_X } from "@/lib/design";
import { breadcrumbList } from "@/lib/seo/jsonld";
import { UNIVERSES, type GuideUniverse } from "@/lib/universes";
import { formatRuntime, tmdbImage } from "@/lib/universes/format";
import { cn } from "@/lib/utils";
import {
  WATCH_COUNTRIES,
  findCrossovers,
  hydrateEntries,
  type HydratedEntry,
} from "@/server/services/universes/hydrate";
import { ShareButton } from "../share-button";
import { Countdown } from "./countdown";
import { DuneSky } from "./dune-sky";
import { BooksCovered, Money, RoleFaces, TellingLengths } from "./extras";
import { SandTitle } from "./sand-title";
import { StageStops } from "./stage-stops";
import styles from "./guide.module.css";
import { Marathon } from "./marathon";
import { WatchOrder } from "./watch-order";
import { WhereToWatch, type WatchProviderLite } from "./where-to-watch";

const display = Gruppo({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-universe-display",
});

const SCORE_MIN = 5;
const SCORE_MAX = 9;
const GRID_SCORES = [6, 7, 8];

function longDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

function runtimeLabel(entry: HydratedEntry): string {
  if (entry.runtime === null) return "Runtime to be announced";
  return `${entry.runtimeIsApprox ? "About " : ""}${formatRuntime(entry.runtime)}`;
}

function kindLabel(entry: HydratedEntry): string {
  if (entry.mediaType === "movie") return "Film";
  if (entry.seasons && entry.seasons > 1) return `Series, ${entry.seasons} seasons`;
  return "Series";
}

function scoreY(score: number): number {
  return Math.min(1, Math.max(0, (score - SCORE_MIN) / (SCORE_MAX - SCORE_MIN)));
}

export async function GuidePage({ universe }: { universe: GuideUniverse }) {
  const entries = await hydrateEntries(universe);
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  const today = new Date().toISOString().slice(0, 10);
  const isReleased = (entry: HydratedEntry) =>
    entry.releaseDate !== null ? entry.releaseDate <= today : entry.releaseYear < Number(today.slice(0, 4));

  const primerEntries = universe.primer.entryKeys
    .map((key) => byKey.get(key))
    .filter((entry): entry is HydratedEntry => entry !== undefined);
  const primerMinutes = primerEntries.reduce((sum, entry) => sum + (entry.runtime ?? 0), 0);

  const scored = entries
    .filter((entry): entry is HydratedEntry & { score: number } => entry.score !== null)
    .sort((a, b) => a.releaseYear - b.releaseYear || a.storyOrder - b.storyOrder);
  const arcPoints = scored
    .map((entry, index) => {
      const x = ((index + 0.5) / scored.length) * 100;
      return `${x.toFixed(2)},${((1 - scoreY(entry.score)) * 100).toFixed(2)}`;
    })
    .join(" ");

  const crossovers = findCrossovers(entries);
  const upcoming = universe.upcoming;
  const upcomingDate = upcoming ? longDate(upcoming.date) : null;

  const toLite = (providers: HydratedEntry["stream"]["US"]): WatchProviderLite[] =>
    providers.map((p) => ({ id: p.id, name: p.name, logoUrl: tmdbImage(p.logoPath, "w92") }));

  const others = UNIVERSES.filter((other) => other.slug !== universe.slug);

  const jsonLd = [
    breadcrumbList([
      { name: "Home", path: "/" },
      { name: "Universes" },
      { name: universe.name },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `${universe.name}: ${universe.headline}`,
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      itemListElement: [...entries]
        .sort((a, b) => a.releaseYear - b.releaseYear || a.storyOrder - b.storyOrder)
        .map((entry, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: entry.displayTitle,
          url: `${SITE_URL}${entry.href}`,
        })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: universe.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ];

  return (
    <div className={cn(styles.page, display.variable, "dark text-foreground")}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className={styles.hero} data-hero-root>
        <DuneSky layer="back" />
        <SandTitle titleId="universe-wordmark" />
        <DuneSky layer="front" />
        <div className={cn(styles.heroCopy, PAGE_PADDING_X, "grid justify-items-center gap-4")}>
          <h1>
            <span id="universe-wordmark" className={styles.wordmark}>
              {universe.name}
            </span>
            <span className="block text-lg font-medium tracking-tight text-white/90 sm:text-xl md:text-2xl">
              {universe.headline}
            </span>
          </h1>
          <p className={cn(styles.answer, "max-w-xl text-sm leading-relaxed text-white/80 md:text-base")}>
            {universe.primer.lead}{" "}
            {primerEntries.map((entry, index) => (
              <span key={entry.key}>
                {index > 0 && " and "}
                <Link href={entry.href} prefetch={false}>
                  {entry.displayTitle} ({entry.releaseYear})
                </Link>
              </span>
            ))}
            {primerMinutes > 0 && `, ${formatRuntime(primerMinutes)} in total.`}
          </p>
          {upcoming && upcomingDate && (
            <Countdown
              date={upcoming.date}
              label={upcoming.label}
              fallback={`${upcoming.label} opens ${upcomingDate}`}
            />
          )}
        </div>
      </header>

      {/* The sand stage: the worm, the duel and the next film, one cloud of sand between them. */}
      <StageStops universe={universe} entries={entries} upcomingDate={upcomingDate} today={today} />

      {primerMinutes > 0 && (
        <section
          aria-label="What you need"
          className={cn(PAGE_PADDING_X, "grid justify-items-center gap-5 py-20 text-center md:py-28")}
        >
          <p>
            <span className={cn(styles.payoffFigure, "block")}>{formatRuntime(primerMinutes)}</span>
            <span className="mt-4 block max-w-md text-base leading-relaxed text-white/80 md:text-lg">
              {universe.primer.lead}
            </span>
          </p>
          <ShareButton
            title={`${universe.name}: ${universe.headline}`}
            text={`${universe.primer.lead} ${formatRuntime(primerMinutes)} in total.`}
            path={`/universe/${universe.slug}`}
            className={styles.shareButton}
          />
        </section>
      )}

      <div className={cn(PAGE_PADDING_X, "space-y-20 pb-12 md:space-y-28")}>
        {universe.tellings && universe.roles && (
          <RoleFaces entries={entries} tellings={universe.tellings} roles={universe.roles} />
        )}
        {universe.tellings && <TellingLengths entries={entries} tellings={universe.tellings} />}
        {universe.books && <BooksCovered entries={entries} books={universe.books} />}
        <Money entries={entries} />

        <section aria-labelledby="order-heading" className="space-y-4">
          <h2 id="order-heading" className={styles.sectionTitle}>
            Every title, in order
          </h2>
          <WatchOrder
            entries={entries.map((entry) => ({
              key: entry.key,
              href: entry.href,
              title: entry.displayTitle,
              kind: kindLabel(entry),
              releaseYear: entry.releaseYear,
              storyDate: entry.storyDate,
              storyOrder: entry.storyOrder,
              essential: entry.essential,
              continuity: entry.continuity,
              runtimeLabel: runtimeLabel(entry),
              score: entry.score,
              posterUrl: tmdbImage(entry.posterPath, "w185"),
              note: entry.note,
            }))}
          />
        </section>

        {scored.length >= 3 && (
          <section aria-labelledby="scores-heading" className="space-y-2">
            <h2 id="scores-heading" className={styles.sectionTitle}>
              Forty years of scores
            </h2>
            <p className="max-w-prose text-sm text-muted-foreground">
              TMDB audience score for each release, oldest first. The live site adds IMDb, Rotten
              Tomatoes, Metacritic and Letterboxd to this chart.
            </p>
            <div className={styles.arc}>
              {GRID_SCORES.map((grid) => (
                <div
                  key={grid}
                  className={styles.arcGrid}
                  style={{ bottom: `${scoreY(grid) * 100}%` }}
                >
                  <span className="absolute -top-2 left-0 bg-black pr-2 text-[11px] font-medium text-muted-foreground tabular-nums">
                    {grid}.0
                  </span>
                </div>
              ))}
              <svg
                className={styles.arcLine}
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <polyline
                  points={arcPoints}
                  fill="none"
                  stroke="var(--viz-1)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <div className={styles.arcColumns}>
                {scored.map((entry) => (
                  <div
                    key={entry.key}
                    className={styles.arcColumn}
                    style={{ "--y": scoreY(entry.score) } as CSSProperties}
                  >
                    <span
                      className={cn(
                        styles.arcValue,
                        "text-xs font-semibold text-foreground tabular-nums"
                      )}
                    >
                      {entry.score.toFixed(1)}
                    </span>
                    <span className={styles.arcDot} />
                  </div>
                ))}
              </div>
            </div>
            <ul
              className="grid text-center"
              style={{ gridTemplateColumns: `repeat(${scored.length}, minmax(0, 1fr))` }}
            >
              {scored.map((entry) => (
                <li key={entry.key} className="px-1 pt-2">
                  <Link
                    href={entry.href}
                    prefetch={false}
                    className="block rounded-sm text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <span className="block tabular-nums text-foreground">{entry.releaseYear}</span>
                    <span className="hidden sm:line-clamp-2">{entry.displayTitle}</span>
                    <span className="sm:hidden">{entry.mediaType === "movie" ? "Film" : "TV"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="marathon-heading" className="space-y-4">
          <h2 id="marathon-heading" className={styles.sectionTitle}>
            Plan a marathon
          </h2>
          <Marathon
            entries={entries
              .filter((entry) => entry.runtime !== null && isReleased(entry))
              .sort((a, b) => a.releaseYear - b.releaseYear || a.storyOrder - b.storyOrder)
              .map((entry) => ({
                key: entry.key,
                href: entry.href,
                title: entry.displayTitle,
                releaseYear: entry.releaseYear,
                runtime: entry.runtime ?? 0,
                essential: entry.essential,
                isMovie: entry.mediaType === "movie",
              }))}
          />
        </section>

        {crossovers.length > 0 && (
          <section aria-labelledby="faces-heading" className="space-y-4">
            <h2 id="faces-heading" className={styles.sectionTitle}>
              Who comes back
            </h2>
            <p className="max-w-prose text-sm text-muted-foreground">
              Cast credited in more than one release, with the years they appear.
            </p>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {crossovers.map((person) => {
                const portrait = tmdbImage(person.profilePath, "w185");
                const years = person.entryKeys
                  .map((key) => byKey.get(key)?.releaseYear)
                  .filter((year): year is number => year !== undefined)
                  .sort((a, b) => a - b);
                return (
                  <li key={person.id}>
                    <Link
                      href={person.href}
                      prefetch={false}
                      className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-card p-2 pr-4 transition-colors hover:border-white/25 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <span className="relative size-11 shrink-0 overflow-hidden rounded-full bg-muted">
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
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{person.name}</span>
                        <span className="block text-xs font-medium text-muted-foreground tabular-nums">
                          {years.join(", ")}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section aria-labelledby="watch-heading" className="space-y-4">
          <h2 id="watch-heading" className={styles.sectionTitle}>
            Where to watch
          </h2>
          <WhereToWatch
            countries={[...WATCH_COUNTRIES]}
            rows={[...entries]
              .sort((a, b) => a.releaseYear - b.releaseYear || a.storyOrder - b.storyOrder)
              .map((entry) => ({
                key: entry.key,
                href: entry.href,
                title: entry.displayTitle,
                releaseYear: entry.releaseYear,
                unreleasedLabel: isReleased(entry)
                  ? null
                  : upcoming?.entryKey === entry.key && upcomingDate
                    ? `In cinemas ${upcomingDate}`
                    : "Not released yet",
                stream: Object.fromEntries(
                  WATCH_COUNTRIES.map((country) => [country, toLite(entry.stream[country])])
                ),
                rentOrBuy: Object.fromEntries(
                  WATCH_COUNTRIES.map((country) => [country, toLite(entry.rentOrBuy[country])])
                ),
              }))}
          />
        </section>

        <section aria-labelledby="faq-heading" className="space-y-4">
          <h2 id="faq-heading" className={styles.sectionTitle}>
            Common questions
          </h2>
          <div className="max-w-3xl divide-y divide-border border-y border-border">
            {universe.faqs.map((faq) => (
              <details key={faq.question} className={styles.faq}>
                <summary className="flex min-h-12 items-center justify-between gap-4 py-3 text-sm font-semibold md:text-base">
                  {faq.question}
                  <span className={cn(styles.faqMark, "text-xl leading-none text-muted-foreground")} aria-hidden="true">
                    +
                  </span>
                </summary>
                <p className="max-w-prose pb-4 text-sm leading-relaxed text-foreground/80">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <nav aria-label="More to explore" className="space-y-4">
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
                <span className="block text-sm text-muted-foreground">The year, month by month</span>
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}
