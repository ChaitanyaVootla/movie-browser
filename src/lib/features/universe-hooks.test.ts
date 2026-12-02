import { describe, expect, it } from "vitest";
import { getUniverse } from "@/lib/universes";
import { UNIVERSE_HOOK_MAX, loreHookTitles } from "./universe-hooks";

describe("loreHookTitles", () => {
  it("asks for every title in story order, as TMDB refs", () => {
    const refs = loreHookTitles([
      { tmdbId: 3, mediaType: "movie", storyOrder: 2 },
      { tmdbId: 9, mediaType: "series", storyOrder: 1 },
    ]);
    expect(refs).toEqual([
      { id: 9, mediaType: "series" },
      { id: 3, mediaType: "movie" },
    ]);
  });

  it("stops at the cap", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({
      tmdbId: i + 1,
      mediaType: "movie" as const,
      storyOrder: i,
    }));
    expect(loreHookTitles(many)).toHaveLength(UNIVERSE_HOOK_MAX);
  });

  it("covers the whole Middle-earth list", () => {
    const universe = getUniverse("middle-earth");
    if (!universe || universe.template !== "lore") throw new Error("no lore universe");
    const refs = loreHookTitles(universe.entries);
    expect(refs).toHaveLength(Math.min(universe.entries.length, UNIVERSE_HOOK_MAX));
  });
});
