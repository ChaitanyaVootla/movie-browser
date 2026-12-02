/**
 * The feature registry is the one list everything else reads. These tests pin
 * its ordering rules and catch a stale snapshot: the generated reverse links,
 * the home preview data and the sitemap's route list are written by
 * `npx tsx scripts/snapshot-feature-links.ts` and must be regenerated when a
 * feature page is added or removed.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getFeaturesFor } from "./links";
import {
  FEATURE_PREVIEWS,
  MOVIE_FEATURES,
  PERSON_FEATURES,
  SERIES_FEATURES,
} from "./links.generated";
import { SPOTLIGHT_PATH, isSpotlightPath } from "./paths";
import { SCOPE_COUNTS } from "./scope-counts.generated";
import { scopeSitemapPaths } from "./scopes";
import {
  FEATURES,
  groupFeatures,
  listHeroFeatures,
  listSpotlight,
  selectSpotlight,
  sortFeatures,
  type FeaturePage,
} from "./registry";

const page = (id: string, extra: Partial<FeaturePage> = {}): FeaturePage => ({
  id,
  source: { type: "universe", slug: id },
  href: `/${id}`,
  title: id,
  blurb: "",
  kind: "Universe",
  updated: "2026-01-01",
  changesDaily: false,
  hero: false,
  spotlightRank: 50,
  art: { backdropPath: null, from: id },
  subpages: [],
  ...extra,
});

describe("feature registry", () => {
  it("has unique ids and hrefs, and every href is a feature path", () => {
    expect(new Set(FEATURES.map((f) => f.id)).size).toBe(FEATURES.length);
    expect(new Set(FEATURES.map((f) => f.href)).size).toBe(FEATURES.length);
    for (const feature of FEATURES) {
      expect(isSpotlightPath(feature.href)).toBe(true);
      for (const sub of feature.subpages) expect(isSpotlightPath(sub.href)).toBe(true);
    }
  });

  it("keeps copy to one line with no em dash or middle dot", () => {
    for (const feature of FEATURES) {
      expect(`${feature.title}${feature.blurb}`).not.toMatch(/[\n—·]/);
    }
  });

  it("sorts timely pages first, soonest first, then by last update", () => {
    const list = [
      page("old", { updated: "2025-01-01" }),
      page("later", { until: "2026-12-31" }),
      page("new", { updated: "2026-06-01" }),
      page("sooner", { until: "2026-12-18" }),
      page("passed", { until: "2026-11-01", updated: "2026-07-01" }),
    ];
    expect(sortFeatures(list, "2026-12-02").map((f) => f.id)).toEqual([
      "sooner",
      "later",
      "passed",
      "new",
      "old",
    ]);
  });

  it("treats `until` as inclusive", () => {
    const year = FEATURES.find((f) => f.id === "year:2026");
    expect(year?.until).toBe("2027-01-31");
    const lastDay = groupFeatures(new Date("2027-01-31T12:00:00Z"));
    expect(lastDay.timely.map((f) => f.id)).toContain("year:2026");
    const { timely, evergreen } = groupFeatures(new Date("2027-02-01T00:00:00Z"));
    expect(timely).toEqual([]);
    expect(evergreen).toHaveLength(FEATURES.length);
  });

  it("puts no feature slide in the home hero today", () => {
    // The 2026 review had one until 2 Dec 2026. It was turned off because the home
    // Spotlight section previews the same page directly under the hero. The
    // carousel can still take feature slides (hero-carousel.test.tsx): set
    // `hero: true` on a registry entry that is NOT one of the two panels.
    expect(FEATURES.filter((f) => f.hero)).toEqual([]);
    expect(listHeroFeatures(new Date("2026-12-02T10:00:00Z"))).toEqual([]);
    expect(listHeroFeatures(new Date("2027-01-31T12:00:00Z"))).toEqual([]);
  });
});

describe("home Spotlight selection", () => {
  const year = (id: string, extra: Partial<FeaturePage> = {}) =>
    page(id, { kind: "Year in review", ...extra });

  it("shows the 2026 review and Avengers: Doomsday on 2 Dec 2026, in that order", () => {
    expect(listSpotlight(new Date("2026-12-02T10:00:00Z")).map((f) => f.id)).toEqual([
      "year:2026",
      "universe:avengers-doomsday",
    ]);
  });

  it("never returns more than the maximum, and returns fewer when there are fewer", () => {
    expect(listSpotlight(new Date("2026-12-02T10:00:00Z"), 2)).toHaveLength(2);
    expect(selectSpotlight([page("only")], "2026-12-02")).toHaveLength(1);
    expect(selectSpotlight([], "2026-12-02")).toEqual([]);
  });

  it("takes one page of each kind before a second of the same kind", () => {
    const list = [
      page("a", { until: "2026-12-10" }),
      page("b", { until: "2026-12-11" }),
      year("y", { until: "2027-01-31" }),
    ];
    expect(
      selectSpotlight(list, "2026-12-02")
        .map((f) => f.id)
        .sort()
    ).toEqual(["a", "y"]);
  });

  it("breaks a tie on the date with spotlightRank, then id, whatever the input order", () => {
    const a = page("a", { until: "2026-12-18" });
    const b = page("b", { until: "2026-12-18", spotlightRank: 2 });
    const c = page("c", { until: "2026-12-18" });
    for (const list of [
      [a, b, c],
      [c, b, a],
      [b, c, a],
    ]) {
      // b wins on rank; a beats c on id for the second slot.
      expect(selectSpotlight(list, "2026-12-02").map((f) => f.id)).toEqual(["b", "a"]);
    }
  });

  it("falls back to pages that are no longer timely", () => {
    const list = [page("old", { until: "2026-01-01" }), year("y2025", { updated: "2026-06-01" })];
    expect(selectSpotlight(list, "2026-12-02")).toHaveLength(2);
  });
});

describe("Spotlight path helper", () => {
  it("matches the index and every feature route, and nothing else", () => {
    expect(SPOTLIGHT_PATH).toBe("/spotlight");
    for (const path of ["/spotlight", "/universe/dune", "/year/2026", "/year/2026/best"]) {
      expect(isSpotlightPath(path)).toBe(true);
    }
    for (const path of [
      "/",
      "/browse",
      "/features",
      "/spotlightx",
      "/universe",
      "/years",
      null,
      undefined,
    ]) {
      expect(isSpotlightPath(path)).toBe(false);
    }
  });
});

describe("generated snapshot (regenerate with scripts/snapshot-feature-links.ts)", () => {
  const known = new Set(FEATURES.map((f) => f.id));

  it("only refers to feature ids the registry has", () => {
    for (const map of [MOVIE_FEATURES, SERIES_FEATURES, PERSON_FEATURES]) {
      for (const ids of Object.values(map)) {
        for (const id of ids) expect(known.has(id)).toBe(true);
      }
    }
  });

  it("covers every curated universe entry", () => {
    expect(getFeaturesFor("movie", 438631).map((f) => f.id)).toEqual(["universe:dune"]);
    expect(getFeaturesFor("series", 84773).map((f) => f.id)).toContain("universe:middle-earth");
    expect(getFeaturesFor("person", 109).map((f) => f.id)).toContain("universe:middle-earth");
    // Inception is in no feature page.
    expect(getFeaturesFor("movie", 27205)).toEqual([]);
  });

  it("has preview data for every feature: figures always, images where the panel has a wall", () => {
    for (const feature of FEATURES) {
      const preview = FEATURE_PREVIEWS[feature.id];
      expect(preview, feature.id).toBeDefined();
      expect(preview?.figures.length, feature.id).toBeGreaterThanOrEqual(2);
      expect(preview?.figures.length, feature.id).toBeLessThanOrEqual(3);
      for (const figure of preview?.figures ?? []) {
        expect(figure.value.length).toBeGreaterThan(0);
        expect(`${figure.value}${figure.label}`).not.toMatch(/[\n—·]/);
      }
      for (const path of preview?.images ?? []) expect(path).toMatch(/^\/[\w-]+\.(jpg|png)$/);
    }
    expect(FEATURE_PREVIEWS["year:2026"]?.images).toHaveLength(8);
    expect(FEATURE_PREVIEWS["universe:avengers-doomsday"]?.images.length).toBeGreaterThanOrEqual(8);
  });

  it("lists every feature URL for the sitemap", () => {
    const file = join(process.cwd(), "scripts/lib/feature-routes.json");
    const parsed = JSON.parse(readFileSync(file, "utf8")) as { routes: { url: string }[] };
    const urls = parsed.routes.map((route) => route.url).sort();
    const expected = [
      SPOTLIGHT_PATH,
      ...FEATURES.flatMap((f) => [f.href, ...f.subpages.map((sub) => sub.href)]),
      // Country and language pages: the sitemap years x the scopes above the index floor.
      ...scopeSitemapPaths(SCOPE_COUNTS),
    ].sort();
    expect(urls).toEqual(expected);
  });
});
