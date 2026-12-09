import { getUniverse } from "@/lib/universes";
import { MOVIE_FEATURES, PERSON_FEATURES, SERIES_FEATURES } from "./links.generated";
import { FEATURES, isTimely, type FeaturePage } from "./registry";

export type FeatureLinkType = "movie" | "series" | "person";

const MAPS = {
  movie: MOVIE_FEATURES,
  series: SERIES_FEATURES,
  person: PERSON_FEATURES,
} as const;

/**
 * The feature pages that refer to this movie, series or person, in registry
 * order. A plain lookup in the generated snapshot: no I/O, safe on the ISR
 * render path of the detail pages. Ids the registry no longer has are dropped.
 */
export function getFeaturesFor(type: FeatureLinkType, id: number): FeaturePage[] {
  const ids = MAPS[type][id];
  if (!ids || ids.length === 0) return [];
  return FEATURES.filter((feature) => ids.includes(feature.id));
}

/** How many backlink banners a title or person page shows at most. */
export const MAX_BACKLINKS = 2;

/**
 * Which feature pages a detail page links back to, best first, at most `max`.
 * A page tied to an event that has not passed comes first; then a universe
 * before a year in review (the universe is about this title, the year lists
 * it); then `spotlightRank`; then `id`, so the order is total.
 */
export function pickBacklinks(
  features: readonly FeaturePage[],
  todayIso: string,
  max = MAX_BACKLINKS
): FeaturePage[] {
  return [...features]
    .sort((a, b) => {
      const aTimely = isTimely(a, todayIso);
      const bTimely = isTimely(b, todayIso);
      if (aTimely !== bTimely) return aTimely ? -1 : 1;
      if (a.kind !== b.kind) return a.kind === "Universe" ? -1 : 1;
      if (a.spotlightRank !== b.spotlightRank) return a.spotlightRank - b.spotlightRank;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    })
    .slice(0, max);
}

/** The backlinks for one title or person as of `now`. */
export function getBacklinksFor(
  type: FeatureLinkType,
  id: number,
  now: Date = new Date()
): FeaturePage[] {
  return pickBacklinks(getFeaturesFor(type, id), now.toISOString().slice(0, 10));
}

/**
 * The action a backlink banner offers, from the page's kind and template (never
 * written per title): "Open the 2026 review", "Open the Dune guide", "Build your
 * Doomsday catch-up list".
 */
export function featureActionLabel(feature: FeaturePage): string {
  if (feature.source.type === "year") return `Open the ${feature.source.year} review`;
  const universe = getUniverse(feature.source.slug);
  if (universe?.template === "guide") return `Open the ${universe.name} guide`;
  if (universe?.template === "prep") return `Build your ${universe.wordmark} catch-up list`;
  if (universe?.template === "lore") return `Follow ${universe.subject}`;
  if (universe?.template === "science") return `Explore ${universe.subject}`;
  return `Open ${feature.title}`;
}
