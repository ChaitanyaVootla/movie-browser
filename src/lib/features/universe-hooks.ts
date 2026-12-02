import type { UniverseEntry } from "@/lib/universes/types";
import type { TitleRef } from "./title-hooks";

/*
 * Which universe titles a page asks an AI one-liner for (pure, no server
 * import). Only cards that are large and carry no hand-written sentence get one:
 * today that is the lore page's "On screen, in story order" poster grid. The
 * guide's watch order has a curated `note` on every row and the prep page has
 * no large title card, so neither asks.
 */

/** Most universe titles one page asks about (the service caps at 60 anyway). */
export const UNIVERSE_HOOK_MAX = 20;

/** The lore grid's titles, in story order, as hook refs. */
export function loreHookTitles(
  entries: readonly Pick<UniverseEntry, "tmdbId" | "mediaType" | "storyOrder">[]
): TitleRef[] {
  return [...entries]
    .sort((a, b) => a.storyOrder - b.storyOrder)
    .slice(0, UNIVERSE_HOOK_MAX)
    .map((entry) => ({ id: entry.tmdbId, mediaType: entry.mediaType }));
}
