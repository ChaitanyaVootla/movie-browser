import { LENSES, YEARS, hubPath, lensPath } from "@/components/features/year-review/lenses";
import { UNIVERSES } from "@/lib/universes";
import type { Universe } from "@/lib/universes";

/**
 * Every feature page on the site, in one list. The site calls the section
 * "Spotlight": the /spotlight index, the two-panel Spotlight section and the hero
 * slide on the home page, the Spotlight banner on title and person pages, the
 * sitemap and the snapshot all read this file.
 *
 * To add a page:
 *  - a universe: add it to `UNIVERSES` (src/lib/universes/index.ts). It appears
 *    here on its own. One more line in `UNIVERSE_CARDS` gives it artwork.
 *  - a year: add it to `YEARS` (year-review/lenses.ts) and one line in `YEAR_CARDS`.
 * Then run `npx tsx scripts/snapshot-feature-links.ts` so the reverse links, the
 * home preview data and the sitemap list pick it up. A new universe TEMPLATE also
 * needs a preview panel (components/features/features/spotlight-preview.tsx).
 *
 * Server-side data. Client components get slim props built from it (see
 * `toFeatureCard`); the two navs import `./paths` instead.
 */

export type FeatureKind = "Universe" | "Year in review";

export interface FeatureArt {
  /** TMDB backdrop file path, chosen by hand. Null renders the plain card. */
  backdropPath: string | null;
  /** Which title the backdrop comes from, for the alt text and the record. */
  from: string;
}

export interface FeaturePage {
  /** Stable key, e.g. "universe:dune" or "year:2026". Used in the generated links. */
  id: string;
  /** What the page is built from: a curated universe or a year. */
  source: { type: "universe"; slug: string } | { type: "year"; year: number };
  href: string;
  title: string;
  /** One line. */
  blurb: string;
  kind: FeatureKind;
  /**
   * ISO date (UTC). The page is tied to an event and is "timely" up to this
   * day: it sorts first and may take a hero slide. Afterwards it stays listed.
   */
  until?: string;
  /** ISO date the page's curated content last changed. The sitemap's lastmod. */
  updated: string;
  /** True when the page's numbers change daily (lastmod is then the run date). */
  changesDaily: boolean;
  /** Ask for a slide in the home hero carousel while the page is timely. */
  hero: boolean;
  /**
   * Editorial order for the home Spotlight section, lower first. It breaks ties
   * between equally timely pages and sets the left-to-right order of the two
   * panels. See `selectSpotlight`.
   */
  spotlightRank: number;
  art: FeatureArt;
  /** Deeper pages under this one (the year lenses). */
  subpages: { href: string; title: string; blurb: string }[];
}

interface CardExtras {
  backdropPath: string;
  from: string;
  updated: string;
  hero?: boolean;
  /** See `FeaturePage.spotlightRank`. Unranked pages share DEFAULT_SPOTLIGHT_RANK. */
  spotlightRank?: number;
}

const DEFAULT_SPOTLIGHT_RANK = 50;

/**
 * Artwork per universe, keyed by slug. Each path was taken from the feature's
 * main title on TMDB (textless backdrops only).
 */
const UNIVERSE_CARDS: Record<string, CardExtras> = {
  // Dune: Part Two (2024), TMDB's first textless backdrop
  dune: {
    backdropPath: "/l6b9YZEokZl1nt7q0pprrur6btG.jpg",
    from: "Dune: Part Two",
    updated: "2026-12-01",
  },
  // The Rings of Power: the Ring itself, the still the page already uses for Isildur
  "middle-earth": {
    backdropPath: "/achmETPRJZc9QVXsMPgHwYEyNar.jpg",
    from: "The Lord of the Rings: The Rings of Power",
    updated: "2026-12-01",
  },
  // Avengers: Doomsday (2026), its own backdrop
  "avengers-doomsday": {
    backdropPath: "/rObL4of4eFA8yWaN9pRFo9aOVNi.jpg",
    from: "Avengers: Doomsday",
    updated: "2026-12-01",
    // Opens the same day as Dune: Part Three; the home section leads with this one.
    spotlightRank: 2,
  },
  // Interstellar (2014): the Endurance passing Gargantua, a textless backdrop
  interstellar: {
    backdropPath: "/pbrkL804c8yAv3zBZR4QPEafpAR.jpg",
    from: "Interstellar",
    updated: "2026-12-09",
  },
};

/**
 * Artwork per year. 2026: Spider-Man: Brand New Day, the year's top-grossing film on TMDB on 1 Dec 2026.
 * 2025 and 2024: the year's most popular film on TMDB on 2 Dec 2026 (the first of `getPopularFilms`).
 *
 * `until` marks the year still running: its page is timely, its numbers move
 * daily and it may take a hero slide. A finished year has no `until` and
 * `hero: false`, so it is listed with the evergreen pages and never on the hero.
 */
const YEAR_CARDS: Record<number, CardExtras & { until?: string }> = {
  2026: {
    backdropPath: "/r08LxMJCbf1SiJIWeyH9aJmdqwC.jpg",
    from: "Spider-Man: Brand New Day",
    updated: "2026-12-01",
    until: "2027-01-31",
    // Off since 2 Dec 2026: the home Spotlight section shows this page as a panel
    // directly under the hero, and a slide above it said the same thing twice.
    hero: false,
    spotlightRank: 1,
  },
  2025: {
    backdropPath: "/iZLqwEwUViJdSkGVjePGhxYzbDb.jpg",
    from: "War of the Worlds",
    updated: "2026-12-02",
    hero: false,
  },
  2024: {
    backdropPath: "/seAIZLEq2Il2psjMUREDbSdRmbu.jpg",
    from: "Kalki 2898-AD",
    updated: "2026-12-02",
    hero: false,
  },
};

const DEFAULT_UPDATED = "2026-12-01";

/** The release a universe page counts down to, when it has one. */
function universeUntil(universe: Universe): string | undefined {
  if (universe.template === "prep") return universe.target.date;
  if (universe.template === "guide") return universe.upcoming?.date;
  return undefined;
}

function universeFeature(universe: Universe): FeaturePage {
  const extras = UNIVERSE_CARDS[universe.slug];
  return {
    id: `universe:${universe.slug}`,
    source: { type: "universe", slug: universe.slug },
    href: `/universe/${universe.slug}`,
    title: universe.name,
    blurb: universe.headline,
    kind: "Universe",
    until: universeUntil(universe),
    updated: extras?.updated ?? DEFAULT_UPDATED,
    changesDaily: false,
    hero: extras?.hero ?? false,
    spotlightRank: extras?.spotlightRank ?? DEFAULT_SPOTLIGHT_RANK,
    art: { backdropPath: extras?.backdropPath ?? null, from: extras?.from ?? universe.name },
    subpages: [],
  };
}

function yearFeature(year: number): FeaturePage {
  const extras = YEAR_CARDS[year];
  return {
    id: `year:${year}`,
    source: { type: "year", year },
    href: hubPath(year),
    title: `${year} in film and TV`,
    blurb: "The year by box office, TMDB score, countries, people, streaming, calendar and genres",
    kind: "Year in review",
    until: extras?.until,
    updated: extras?.updated ?? DEFAULT_UPDATED,
    // Rankings move every day while the year is running; a finished year's are settled.
    changesDaily: extras?.until !== undefined,
    hero: extras?.hero ?? false,
    spotlightRank: extras?.spotlightRank ?? DEFAULT_SPOTLIGHT_RANK,
    art: { backdropPath: extras?.backdropPath ?? null, from: extras?.from ?? String(year) },
    subpages: LENSES.map((lens) => ({
      href: lensPath(year, lens.slug),
      title: lens.heading(year),
      blurb: lens.blurb,
    })),
  };
}

export const FEATURES: readonly FeaturePage[] = [
  ...YEARS.map(yearFeature),
  ...UNIVERSES.map(universeFeature),
];

export function getFeature(id: string): FeaturePage | undefined {
  return FEATURES.find((feature) => feature.id === id);
}

/** `until` is inclusive: the page is timely through that day. */
export function isTimely(feature: FeaturePage, todayIso: string): boolean {
  return feature.until !== undefined && feature.until >= todayIso;
}

/**
 * Most timely first: pages tied to an event that has not passed, soonest
 * first; then everything else, most recently updated first. Ties keep the
 * registry order.
 */
export function sortFeatures(features: readonly FeaturePage[], todayIso: string): FeaturePage[] {
  return features
    .map((feature, index) => ({ feature, index }))
    .sort((a, b) => {
      const aTimely = isTimely(a.feature, todayIso);
      const bTimely = isTimely(b.feature, todayIso);
      if (aTimely !== bTimely) return aTimely ? -1 : 1;
      if (aTimely && bTimely && a.feature.until !== b.feature.until) {
        return (a.feature.until ?? "") < (b.feature.until ?? "") ? -1 : 1;
      }
      if (a.feature.updated !== b.feature.updated) {
        return a.feature.updated > b.feature.updated ? -1 : 1;
      }
      return a.index - b.index;
    })
    .map(({ feature }) => feature);
}

function todayIso(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** The list in display order as of `now`. */
export function listFeatures(now: Date = new Date()): FeaturePage[] {
  return sortFeatures(FEATURES, todayIso(now));
}

/** The same order, split into the pages tied to an event that has not passed and the rest. */
export function groupFeatures(now: Date = new Date()): {
  timely: FeaturePage[];
  evergreen: FeaturePage[];
} {
  const today = todayIso(now);
  const all = sortFeatures(FEATURES, today);
  return {
    timely: all.filter((feature) => isTimely(feature, today)),
    evergreen: all.filter((feature) => !isTimely(feature, today)),
  };
}

/**
 * The pages the home Spotlight section previews: at most `max`, fully ordered
 * (no two inputs can tie, so the result never depends on registry order).
 *
 * 1. Rank every page: timely before not; among timely pages the nearer `until`
 *    first; then `spotlightRank`; then the later `updated`; then `id`.
 * 2. Take the best page of each kind first, so two panels are never the same
 *    kind while another kind has a page to show. Fill what is left in rank order.
 * 3. Show the picks in `spotlightRank` order (then by step 1's order).
 */
export function selectSpotlight(
  features: readonly FeaturePage[],
  todayIso: string,
  max = 2
): FeaturePage[] {
  const ranked = [...features].sort((a, b) => {
    const aTimely = isTimely(a, todayIso);
    const bTimely = isTimely(b, todayIso);
    if (aTimely !== bTimely) return aTimely ? -1 : 1;
    if (aTimely && bTimely && a.until !== b.until)
      return (a.until ?? "") < (b.until ?? "") ? -1 : 1;
    if (a.spotlightRank !== b.spotlightRank) return a.spotlightRank - b.spotlightRank;
    if (a.updated !== b.updated) return a.updated > b.updated ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const picks: FeaturePage[] = [];
  const kinds = new Set<FeatureKind>();
  for (const feature of ranked) {
    if (picks.length >= max) break;
    if (kinds.has(feature.kind)) continue;
    kinds.add(feature.kind);
    picks.push(feature);
  }
  for (const feature of ranked) {
    if (picks.length >= max) break;
    if (!picks.includes(feature)) picks.push(feature);
  }

  return picks
    .map((feature) => ({ feature, order: ranked.indexOf(feature) }))
    .sort((a, b) => a.feature.spotlightRank - b.feature.spotlightRank || a.order - b.order)
    .map(({ feature }) => feature);
}

/** The home Spotlight panels as of `now`. */
export function listSpotlight(now: Date = new Date(), max = 2): FeaturePage[] {
  return selectSpotlight(FEATURES, todayIso(now), max);
}

/** The pages that ask for a hero slide and are still timely, in display order. */
export function listHeroFeatures(now: Date = new Date()): FeaturePage[] {
  const today = todayIso(now);
  return sortFeatures(FEATURES, today).filter(
    (feature) => feature.hero && isTimely(feature, today)
  );
}

/** What a card or a hero slide needs. Small on purpose: it crosses into client components. */
export interface FeatureCardData {
  id: string;
  href: string;
  title: string;
  blurb: string;
  kind: FeatureKind;
  backdropPath: string | null;
  artFrom: string;
  /** Link text for the hero slide. */
  cta: string;
}

const CTA: Record<FeatureKind, string> = {
  Universe: "Open the guide",
  "Year in review": "See the year in review",
};

export function toFeatureCard(feature: FeaturePage): FeatureCardData {
  return {
    id: feature.id,
    href: feature.href,
    title: feature.title,
    blurb: feature.blurb,
    kind: feature.kind,
    cta: CTA[feature.kind],
    backdropPath: feature.art.backdropPath,
    artFrom: feature.art.from,
  };
}
