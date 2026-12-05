/**
 * Streaming-service names as TMDB gives them, folded into one service each.
 * Pure: shared by the /browse services filter (browse-options.ts) and the
 * details list's per-title services (browse-extras.ts).
 */

/**
 * Entries that read as duplicates in a logo grid. TMDB lists every add-on
 * channel ("HBO Max Amazon Channel"), JustWatch's own aggregator tiers, ad
 * tiers ("Netflix Standard with Ads"), and the stores that share a
 * subscription's logo (Amazon Video next to Prime Video, Apple TV Store next to
 * Apple TV). Filtering by the main service already covers what people want.
 */
const NOISE =
  /(amazon|apple tv|roku premium|youtube tv)\s+channel|^justwatch|with\s+ads$|^amazon video$|^apple tv store$/i;

export const CHANNEL = /\s+(amazon|apple tv|roku premium|youtube tv)\s+channel$/i;

/** "Paramount Plus Premium" and "Paramount Plus Essential" are one service here. */
const TIER = /\s+(premium|essential|basic|standard|ad-free)$/i;

export function isListedProvider(name: string): boolean {
  return !NOISE.test(name.replace(/\s+/g, " ").trim());
}

export function serviceName(name: string): string {
  return name.replace(/\s+/g, " ").trim().replace(TIER, "");
}

/**
 * One service however TMDB names its variants: "HBO Max Amazon Channel",
 * "Netflix Standard with Ads", "Paramount Plus Essential", "VIX " all fold into
 * their service. `key` compares ("paramount+" for Paramount Plus / Paramount+);
 * `name` is for display; `variant` is true when the name was a channel or tier.
 */
export function canonicalService(raw: string): {
  key: string;
  name: string;
  variant: boolean;
} {
  const clean = raw.replace(/\s+/g, " ").trim();
  const name = clean
    .replace(CHANNEL, "")
    .replace(/\s+(standard\s+)?with\s+ads$/i, "")
    .replace(TIER, "");
  const key = name
    .toLowerCase()
    .replace(/\s+plus\b/g, "+")
    .replace(/[^a-z0-9+]/g, "");
  return { key, name, variant: name !== clean };
}
