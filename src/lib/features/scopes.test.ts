/**
 * Country and language pages: the fixed tables and the rules that decide which
 * URL is a page (slug, year, enough films), which pages are indexed and which
 * go in the sitemap. A mistake in any of these is invisible to typecheck: it
 * shows up as a duplicate URL, a thin page in Google's index, or a dead link.
 */
import { describe, expect, it } from "vitest";
import { YEARS } from "@/components/features/year-review/lenses";
import { isImmersivePath, isSpotlightPath } from "./paths";
import { scopeYearMeta } from "./scope-meta";
import {
  COUNTRY_SCOPES,
  LANGUAGE_HOMES,
  LANGUAGE_SCOPES,
  SCOPE_CROSS_LINK_MIN_FILMS,
  SCOPE_FIRST_YEAR,
  SCOPE_INDEX_MIN_FILMS,
  SCOPE_MIN_FILMS,
  SCOPE_SITEMAP_YEARS,
  crossRowHasLink,
  findScope,
  hasYearReview,
  jumpScopes,
  latestScopeYear,
  neighbourYears,
  parseScopeYear,
  scopeByCode,
  scopeHeading,
  scopeKey,
  scopePath,
  scopeSitemapPaths,
  scopeStanding,
  scopesWithPage,
  yearHasPage,
} from "./scopes";

const NOW = new Date("2026-12-03T12:00:00Z");

function get(type: "country" | "language", slug: string) {
  const scope = findScope(type, slug);
  if (!scope) throw new Error(`no ${type} ${slug}`);
  return scope;
}

describe("slug tables", () => {
  it("covers the review's 47 countries and about 30 languages", () => {
    expect(COUNTRY_SCOPES).toHaveLength(47);
    expect(LANGUAGE_SCOPES).toHaveLength(30);
  });

  it("has lowercase ASCII slugs, unique within a type, and unique codes", () => {
    for (const scopes of [COUNTRY_SCOPES, LANGUAGE_SCOPES]) {
      for (const scope of scopes) expect(scope.slug, scope.name).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(new Set(scopes.map((scope) => scope.slug)).size).toBe(scopes.length);
      expect(new Set(scopes.map((scope) => scope.code)).size).toBe(scopes.length);
    }
    for (const scope of COUNTRY_SCOPES) expect(scope.code).toMatch(/^[A-Z]{2}$/);
    for (const scope of LANGUAGE_SCOPES) expect(scope.code).toMatch(/^[a-z]{2}$/);
  });

  it("finds a scope by its exact slug only", () => {
    expect(get("country", "united-states").code).toBe("US");
    expect(get("country", "south-korea").code).toBe("KR");
    expect(get("language", "hindi").code).toBe("hi");
    // TMDB's own codes: zh is Mandarin, cn is Cantonese.
    expect(get("language", "mandarin").code).toBe("zh");
    expect(get("language", "cantonese").code).toBe("cn");
    for (const slug of ["India", "INDIA", "in", "atlantis", "", "united states", "india/"]) {
      expect(findScope("country", slug), slug).toBeUndefined();
    }
    // A country slug is not a language slug.
    expect(findScope("language", "india")).toBeUndefined();
    expect(scopeByCode("country", "IN")?.slug).toBe("india");
    expect(scopeByCode("language", "xx")).toBeUndefined();
  });

  it("names each language's home countries from the country table, five at most", () => {
    for (const language of LANGUAGE_SCOPES) {
      const homes = LANGUAGE_HOMES[language.code];
      expect(homes, language.name).toBeDefined();
      expect(homes?.length ?? 0).toBeGreaterThan(0);
      expect(homes?.length ?? 0).toBeLessThanOrEqual(5);
      for (const code of homes ?? []) expect(scopeByCode("country", code), code).toBeDefined();
    }
  });

  it("never gives a country page and a language page the same title", () => {
    const titles = [...COUNTRY_SCOPES, ...LANGUAGE_SCOPES].map((scope) =>
      scopeHeading(scope, 2026)
    );
    expect(new Set(titles).size).toBe(titles.length);
    expect(scopeHeading(get("country", "india"), 2026)).toBe("Indian films of 2026");
    expect(scopeHeading(get("language", "telugu"), 2019)).toBe("Telugu films of 2019");
    expect(scopeHeading(get("country", "france"), 2026)).toBe("French films of 2026");
    expect(scopeHeading(get("language", "french"), 2026)).toBe("French-language films of 2026");
  });
});

describe("years", () => {
  it("accepts 1970 to the calendar year and nothing else", () => {
    expect(SCOPE_FIRST_YEAR).toBe(1970);
    expect(latestScopeYear(NOW)).toBe(2026);
    expect(parseScopeYear("1970", NOW)).toBe(1970);
    expect(parseScopeYear("1995", NOW)).toBe(1995);
    expect(parseScopeYear("2026", NOW)).toBe(2026);
    expect(parseScopeYear("1969", NOW)).toBeNull();
    expect(parseScopeYear("1900", NOW)).toBeNull();
    expect(parseScopeYear("2027", NOW)).toBeNull();
    // The next year becomes a page on 1 January (UTC).
    expect(parseScopeYear("2027", new Date("2027-01-01T00:00:00Z"))).toBe(2027);
  });

  it("rejects other spellings of a year, which would be duplicate URLs", () => {
    for (const value of ["2025.0", " 2025", "02025", "2025e0", "+2025", "", "latest", "0x7E9"]) {
      expect(parseScopeYear(value, NOW), value).toBeNull();
    }
  });

  it("links up to the year review only where there is one", () => {
    for (const year of YEARS) expect(hasYearReview(year)).toBe(true);
    expect(hasYearReview(1995)).toBe(false);
  });

  it("builds one path per scope and year", () => {
    expect(scopePath(get("country", "india"), 2026)).toBe("/country/india/2026");
    expect(scopePath(get("language", "telugu"), 2019)).toBe("/language/telugu/2019");
  });
});

describe("which pages exist and which are indexed", () => {
  it("has no page under five films, and no index under twenty", () => {
    expect(SCOPE_MIN_FILMS).toBe(5);
    expect(SCOPE_INDEX_MIN_FILMS).toBe(20);
    expect(scopeStanding(0)).toBe("missing");
    expect(scopeStanding(4)).toBe("missing");
    expect(scopeStanding(5)).toBe("noindex");
    expect(scopeStanding(19)).toBe("noindex");
    expect(scopeStanding(20)).toBe("indexed");
    expect(scopeStanding(734)).toBe("indexed");
  });

  it("marks the 5 to 19 band noindex, follow and leaves the rest indexable", () => {
    const india = get("country", "india");
    const thin = scopeYearMeta(india, 1971, 12, ["A"], "in 1971");
    expect(thin.robots).toEqual({ index: false, follow: true });
    const full = scopeYearMeta(
      india,
      2026,
      734,
      ["Alpha", "Bravo", "Charlie", "Delta"],
      "in 2026 so far"
    );
    expect(full.robots).toBeUndefined();
    expect(full.alternates?.canonical).toMatch(/\/country\/india\/2026$/);
    expect(full.title).toBe("Indian films of 2026: top films, languages and box office");
    expect(full.description).toContain("TMDB lists 734 new feature films from India");
    expect(full.description).toContain("Alpha, Bravo and Charlie have the most TMDB votes.");
    expect(full.description).not.toContain("Delta");
    const telugu = scopeYearMeta(get("language", "telugu"), 2019, 212, ["Alpha"], "in 2019");
    expect(telugu.title).toBe("Telugu films of 2019: top films, countries and box office");
    expect(telugu.description).toContain(
      "TMDB lists 212 feature films in Telugu released in 2019."
    );
    expect(telugu.description).toContain("Alpha has the most TMDB votes.");
  });

  it("puts only the sitemap years x scopes at or above the index floor in the sitemap", () => {
    const [first] = SCOPE_SITEMAP_YEARS;
    if (first === undefined) throw new Error("no sitemap years");
    const india = get("country", "india");
    const kenya = get("country", "kenya");
    const greece = get("country", "greece");
    const telugu = get("language", "telugu");
    const counts = {
      [scopeKey(india)]: 734,
      [scopeKey(kenya)]: 4,
      [scopeKey(greece)]: 19,
      [scopeKey(telugu)]: 20,
    };
    expect(scopeSitemapPaths({ [first]: counts })).toEqual([
      scopePath(india, first),
      scopePath(telugu, first),
    ]);
    // A year outside the sitemap years adds nothing, whatever its counts.
    expect(scopeSitemapPaths({ 1995: counts })).toEqual([]);
    expect(scopeSitemapPaths({})).toEqual([]);
    // The directories and jump lists offer every scope with a page, indexed or not.
    expect(scopesWithPage("country", counts).map((scope) => scope.slug)).toEqual([
      "india",
      "greece",
    ]);
    expect(scopesWithPage("language", counts).map((scope) => scope.slug)).toEqual(["telugu"]);
    expect(scopesWithPage("country", undefined)).toEqual([]);
  });

  it("keeps the sitemap years to the review years for now", () => {
    expect([...SCOPE_SITEMAP_YEARS]).toEqual([...YEARS]);
  });
});

describe("no link on these pages leads to a 404", () => {
  it("offers a neighbouring year only inside the range and only when it has a page", () => {
    expect(neighbourYears(1995, NOW)).toEqual({ earlier: 1994, later: 1996 });
    // The ends of the range have one neighbour.
    expect(neighbourYears(SCOPE_FIRST_YEAR, NOW)).toEqual({ earlier: null, later: 1971 });
    expect(neighbourYears(2026, NOW)).toEqual({ earlier: 2025, later: null });
    // The year switcher shows a pill only for a count that is known and enough.
    expect(yearHasPage(734)).toBe(true);
    expect(yearHasPage(SCOPE_MIN_FILMS)).toBe(true);
    expect(yearHasPage(SCOPE_MIN_FILMS - 1)).toBe(false);
    expect(yearHasPage(0)).toBe(false);
    // TMDB did not answer: no pill, rather than a link nobody checked.
    expect(yearHasPage(null)).toBe(false);
  });

  it("links a cross-cut row only from twenty films, and only to a scope that has a page", () => {
    expect(SCOPE_CROSS_LINK_MIN_FILMS).toBe(20);
    const telugu = get("language", "telugu");
    const kannada = get("language", "kannada");
    expect(crossRowHasLink(134, telugu, undefined)).toBe(true);
    expect(crossRowHasLink(20, telugu, undefined)).toBe(true);
    expect(crossRowHasLink(19, telugu, undefined)).toBe(false);
    // A language or country that has no page at all (Norwegian, say) never links.
    expect(crossRowHasLink(500, undefined, undefined)).toBe(false);
    // With the year's snapshot, the target must be known to have a page too.
    const counts = { [scopeKey(telugu)]: 79, [scopeKey(kannada)]: 3 };
    expect(crossRowHasLink(134, telugu, counts)).toBe(true);
    expect(crossRowHasLink(63, kannada, counts)).toBe(false);
    expect(crossRowHasLink(63, get("language", "tamil"), counts)).toBe(false);
  });

  it("offers every scope with a page for a snapshot year, and a short fixed list otherwise", () => {
    const india = get("country", "india");
    const kenya = get("country", "kenya");
    const counts = { [scopeKey(india)]: 734, [scopeKey(kenya)]: 4 };
    expect(jumpScopes("country", counts).map((scope) => scope.slug)).toEqual(["india"]);
    expect(jumpScopes("language", counts)).toEqual([]);

    const countries = jumpScopes("country", undefined);
    const languages = jumpScopes("language", undefined);
    // About sixteen countries and twelve languages, never the whole table.
    expect(countries.length).toBeGreaterThanOrEqual(12);
    expect(countries.length).toBeLessThanOrEqual(16);
    expect(languages.length).toBeGreaterThanOrEqual(10);
    expect(languages.length).toBeLessThanOrEqual(12);
    expect(countries.length).toBeLessThan(COUNTRY_SCOPES.length);
    for (const scope of countries) expect(COUNTRY_SCOPES).toContain(scope);
    for (const scope of languages) expect(LANGUAGE_SCOPES).toContain(scope);
    // Measured too thin in some year since 1970 to be offered unchecked.
    const offered = new Set([...countries, ...languages].map((scope) => scopeKey(scope)));
    for (const key of [
      "country:CN",
      "country:RU",
      "country:BR",
      "country:AR",
      "country:KE",
      "language:te",
      "language:cn",
      "language:ta",
    ]) {
      expect(offered.has(key), key).toBe(false);
    }
    for (const key of ["country:US", "country:IN", "country:JP", "language:en", "language:hi"]) {
      expect(offered.has(key), key).toBe(true);
    }
  });
});

describe("navigation", () => {
  it("condenses the navbar and lights Spotlight on country and language pages", () => {
    for (const path of ["/country/india/2026", "/language/telugu/2019", "/year/2026"]) {
      expect(isImmersivePath(path), path).toBe(true);
      expect(isSpotlightPath(path), path).toBe(true);
    }
    expect(isImmersivePath("/spotlight")).toBe(false);
    expect(isSpotlightPath("/spotlight")).toBe(true);
    // The site's own country-ish pages are not feature pages.
    for (const path of ["/countryside", "/browse", "/", null]) {
      expect(isImmersivePath(path), String(path)).toBe(false);
    }
  });
});
