import { describe, expect, it } from "vitest";
import { getPageTypeFromPath, SPOTLIGHT_PAGE_TYPES } from "./page-type";
import { getPageTypeFromPath as fromContextCore } from "./context-core";

describe("getPageTypeFromPath", () => {
  it.each([
    ["/", "home"],
    ["/movie/157336/interstellar", "movie"],
    ["/series/1399/game-of-thrones", "series"],
    ["/person/1892/matt-damon", "person"],
    ["/browse?genre=18", "browse"],
    ["/topics", "topics"],
    ["/topics/heist", "topic_detail"],
    ["/library", "library"],
    ["/search?q=dune", "search"],
    ["/admin", "admin"],
  ])("%s -> %s", (path, type) => {
    expect(getPageTypeFromPath(path)).toBe(type);
  });

  it.each([
    ["/spotlight", "spotlight"],
    ["/universe/dune", "universe"],
    ["/universe/middle-earth", "universe"],
    ["/year/2025", "year"],
    ["/year/2025/countries", "year"],
    ["/country/india/2024", "country"],
    ["/country/india", "country"],
    ["/language/korean/2023", "language"],
    ["/Year/2026?x=1", "year"],
  ])("Spotlight: %s -> %s", (path, type) => {
    expect(getPageTypeFromPath(path)).toBe(type);
  });

  it("does not claim paths that only share a prefix", () => {
    expect(getPageTypeFromPath("/yearly-picks")).toBe("other");
    expect(getPageTypeFromPath("/countryside")).toBe("other");
    expect(getPageTypeFromPath("/spotlights")).toBe("other");
  });

  it("every Spotlight family is listed in SPOTLIGHT_PAGE_TYPES", () => {
    for (const path of ["/spotlight", "/universe/dune", "/year/2025", "/country/japan/2020", "/language/hindi/2021"]) {
      expect(SPOTLIGHT_PAGE_TYPES).toContain(getPageTypeFromPath(path));
    }
  });

  it("the proxy's import is the same function", () => {
    expect(fromContextCore).toBe(getPageTypeFromPath);
  });
});
