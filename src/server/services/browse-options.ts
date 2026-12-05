/**
 * The choices behind /browse's logo pickers: the streaming services TMDB lists
 * for one region, plus the curated studios (movies) or networks (series) with
 * their names and logos. Served by GET /browse/options (edge-cached a day).
 */
import {
  getCatalogEntity,
  getWatchProviderCatalog,
  type WatchProviderEntry,
} from "@/server/services/tmdb";
import { NETWORK_IDS, STUDIO_IDS, type MediaKind } from "@/lib/browse/options";
import { tmdbLogger as logger } from "@/lib/logger";

export interface BrowseOption {
  id: number;
  name: string;
  logo: string | null;
}

export interface BrowseOptions {
  region: string;
  providers: BrowseOption[];
  /** Studios for movies, networks for series. */
  makers: BrowseOption[];
}

/** TMDB lists ~90 services for a big region; the long tail is mostly channels nobody filters by. */
const MAX_PROVIDERS = 48;

/**
 * Entries that read as duplicates in a logo grid. TMDB lists every add-on
 * channel ("HBO Max Amazon Channel"), JustWatch's own aggregator tiers, ad
 * tiers ("Netflix Standard with Ads"), and the stores that share a
 * subscription's logo (Amazon Video next to Prime Video, Apple TV Store next to
 * Apple TV). Filtering by the main service already covers what people want.
 */
const NOISE =
  /(amazon|apple tv|roku premium|youtube tv)\s+channel|^justwatch|with\s+ads$|^amazon video$|^apple tv store$/i;

const CHANNEL = /\s+(amazon|apple tv|roku premium|youtube tv)\s+channel$/i;

/** "Paramount Plus Premium" and "Paramount Plus Essential" are one service here. */
const TIER = /\s+(premium|essential|basic|standard|ad-free)$/i;

export function isListedProvider(name: string): boolean {
  return !NOISE.test(name.replace(/\s+/g, " ").trim());
}

export function serviceName(name: string): string {
  return name.replace(/\s+/g, " ").trim().replace(TIER, "");
}

/**
 * Highest-priority first; one tile per service. A filtered-out tier is not
 * lost: the remaining tile's id stands for the service (TMDB attaches titles to
 * every tier, and the top tier carries the widest catalogue).
 */
function listProviders(results: WatchProviderEntry[], region: string): BrowseOption[] {
  // TMDB ranks add-on channels above the services themselves ("HBO Max Amazon
  // Channel" 16th in the US, "HBO Max" 156th), so a service takes the best rank
  // of its own entry and of its channels.
  const rank = new Map<string, number>();
  for (const p of results) {
    const own = p.display_priorities?.[region] ?? 999;
    const base = serviceName(p.provider_name.replace(CHANNEL, "")).toLowerCase();
    rank.set(base, Math.min(rank.get(base) ?? 999, own));
  }
  const rankOf = (p: WatchProviderEntry) =>
    rank.get(serviceName(p.provider_name).toLowerCase()) ?? 999;

  const seen = new Set<string>();
  const out: BrowseOption[] = [];
  const sorted = [...results].sort((a, b) => rankOf(a) - rankOf(b));
  for (const p of sorted) {
    if (!p.logo_path || !isListedProvider(p.provider_name)) continue;
    const name = serviceName(p.provider_name);
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: p.provider_id, name, logo: p.logo_path });
    if (out.length >= MAX_PROVIDERS) break;
  }
  return out;
}

export async function getBrowseOptions(media: MediaKind, region: string): Promise<BrowseOptions> {
  const [providers, makers] = await Promise.all([
    getWatchProviderCatalog(media, region)
      .then(({ results }) => listProviders(results, region))
      .catch((error: unknown) => {
        logger.warn({ event: "browse_options_providers_failed", region, error: String(error) });
        return [] as BrowseOption[];
      }),
    Promise.all(
      (media === "tv" ? NETWORK_IDS : STUDIO_IDS).map((id) =>
        getCatalogEntity(media === "tv" ? "network" : "company", id)
          .then((e): BrowseOption => ({ id: e.id, name: e.name, logo: e.logo_path ?? null }))
          .catch(() => null)
      )
    ).then((list) => list.filter((x): x is BrowseOption => x !== null)),
  ]);
  return { region, providers, makers };
}
