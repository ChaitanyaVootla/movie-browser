import { describe, expect, it } from "vitest";
import { FEATURES } from "@/lib/features/registry";
import { buildNavigationPath, navigateTool, spotlightPath } from "./navigation";

describe("navigate_to paths", () => {
  it("opens Spotlight: the index, a universe by slug or loose name, a year", () => {
    expect(buildNavigationPath({ type: "spotlight" })).toEqual({ path: "/spotlight" });
    const universe = FEATURES.find((f) => f.source.type === "universe");
    const year = FEATURES.find((f) => f.source.type === "year");
    if (universe?.source.type === "universe") {
      expect(spotlightPath(universe.source.slug)).toBe(universe.href);
      expect(spotlightPath(` ${universe.source.slug.replace(/-/g, " ").toUpperCase()} `)).toBe(universe.href);
    }
    if (year?.source.type === "year") expect(spotlightPath(String(year.source.year))).toBe(year.href);
    expect(spotlightPath("not-a-page")).toBe("/spotlight");
  });

  it("opens the Library's Watching section", () => {
    expect(buildNavigationPath({ type: "watching" })).toEqual({ path: "/library/watching" });
  });

  it("still requires an id for title pages", () => {
    expect(buildNavigationPath({ type: "movie" })).toHaveProperty("error");
    expect(buildNavigationPath({ type: "series_discussions", id: 1396 })).toEqual({ path: "/series/1396/discussions" });
  });

  it("lists every Spotlight key in its description", () => {
    for (const f of FEATURES) {
      const key = f.source.type === "universe" ? f.source.slug : String(f.source.year);
      expect(navigateTool.description).toContain(key);
    }
  });
});
