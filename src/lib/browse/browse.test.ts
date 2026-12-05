import { describe, expect, it } from "vitest";
import { browseParamsFromSearch, buildBrowseUrl } from "@/lib/discover";
import { discoverResultsQuery, parseDiscoverResultsQuery } from "@/lib/discover-results";
import {
  activeFilterCount,
  clearFilters,
  cycleGenre,
  decadeKey,
  setRuntime,
  setRuntimeRange,
  setScore,
  setYears,
  switchMediaType,
  withRegion,
  type BrowseParams,
} from "./state";
import { activeLens, addDays, applyLens, lensesFor } from "./lenses";
import { browseTitle, filterChips, EMPTY_NAMES } from "./describe";

const movie = (p: Omit<BrowseParams, "media_type"> = {}): BrowseParams => ({
  media_type: "movie",
  sort_by: "popularity.desc",
  ...p,
});

describe("URL round trip for the new filters", () => {
  it("keeps studios, networks, TV status/type, genre match, availability and vote cap", () => {
    const url = buildBrowseUrl({
      media_type: "tv",
      with_genres: [18, 35],
      genre_mode: "any",
      with_networks: [49, 213],
      with_status: "0|3",
      with_type: "4",
      with_watch_monetization_types: "free|ads",
      watch_region: "IN",
      "vote_count.lte": 500,
    });
    const back = browseParamsFromSearch(new URLSearchParams(url.split("?")[1]));
    expect(back).toMatchObject({
      media_type: "tv",
      with_genres: [18, 35],
      genre_mode: "any",
      with_networks: [49, 213],
      with_status: "0|3",
      with_type: "4",
      with_watch_monetization_types: "free|ads",
      watch_region: "IN",
      "vote_count.lte": 500,
    });
  });

  it("drops unknown codes instead of passing them to TMDB", () => {
    const p = browseParamsFromSearch(
      new URLSearchParams("status=0|9&availability=free|steal&tv_type=x")
    );
    expect(p.with_status).toBe("0");
    expect(p.with_watch_monetization_types).toBe("free");
    expect(p.with_type).toBeUndefined();
  });

  it("canonical results query sorts code lists, so pick order shares one edge key", () => {
    const a = discoverResultsQuery(movie({ certification: "R|PG", with_companies: [420, 3] }), 1);
    const b = discoverResultsQuery(movie({ certification: "PG|R", with_companies: [3, 420] }), 1);
    expect(a).toBe(b);
    expect(parseDiscoverResultsQuery(a).ok).toBe(true);
  });

  it("drops a genre match with no genres", () => {
    expect(discoverResultsQuery(movie({ genre_mode: "any" }), 1)).toBe("page=1");
  });
});

describe("genres cycle off → include → exclude → off", () => {
  it("cycles one genre through three states", () => {
    let p = movie();
    p = cycleGenre(p, 27);
    expect(p.with_genres).toEqual([27]);
    p = cycleGenre(p, 27);
    expect(p.with_genres).toBeUndefined();
    expect(p.without_genres).toEqual([27]);
    p = cycleGenre(p, 27);
    expect(p.without_genres).toBeUndefined();
  });
});

describe("years and runtime", () => {
  it("a decade sets the range and clears a date window", () => {
    const p = setYears(movie({ "primary_release_date.gte": "2026-01-01" }), 1980, 1989);
    expect(p).toMatchObject({ year_gte: 1980, year_lte: 1989 });
    expect(p["primary_release_date.gte"]).toBeUndefined();
    expect(decadeKey(p)).toBe("1980s");
  });

  it("runtime choices differ for films and episodes", () => {
    expect(setRuntime(movie(), "short")["with_runtime.lte"]).toBe(89);
    expect(setRuntime({ media_type: "tv" }, "short")["with_runtime.lte"]).toBe(30);
    expect(setRuntime(movie({ "with_runtime.lte": 89 }), null)["with_runtime.lte"]).toBeUndefined();
  });
});

describe("services need a region", () => {
  it("pins the viewer's region when a service is picked, drops it when none is", () => {
    expect(withRegion(movie({ with_watch_providers: [8] }), "IN").watch_region).toBe("IN");
    expect(
      withRegion(movie({ with_watch_providers: [8], watch_region: "US" }), "IN").watch_region
    ).toBe("US");
    expect(withRegion(movie({ watch_region: "US" }), "IN").watch_region).toBeUndefined();
  });
});

describe("switching movies ↔ series", () => {
  it("keeps shared filters, drops type-specific ones, maps date sorts and windows", () => {
    const p = switchMediaType(
      movie({
        sort_by: "primary_release_date.desc",
        with_genres: [27],
        certification: "R",
        with_companies: [41077],
        with_original_language: "ko",
        "primary_release_date.gte": "2026-10-01",
        with_watch_providers: [8],
        watch_region: "US",
      }),
      "tv"
    );
    expect(p).toMatchObject({
      media_type: "tv",
      sort_by: "first_air_date.desc",
      with_original_language: "ko",
      "first_air_date.gte": "2026-10-01",
      with_watch_providers: [8],
    });
    expect(p.with_genres).toBeUndefined();
    expect(p.certification).toBeUndefined();
    expect(p.with_companies).toBeUndefined();
    expect(p["primary_release_date.gte"]).toBeUndefined();
  });

  it("revenue has no series equivalent", () => {
    expect(switchMediaType(movie({ sort_by: "revenue.desc" }), "tv").sort_by).toBe(
      "popularity.desc"
    );
  });
});

describe("quick picks", () => {
  it("adds days in UTC across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("the default page is the Popular pick; a pick is active only when it is the whole filter set", () => {
    const lenses = lensesFor("movie", "2026-12-06");
    expect(activeLens(movie(), lenses)?.key).toBe("popular");
    const top = applyLens(movie({ hideWatched: true }), lenses[1]);
    expect(top.hideWatched).toBe(true);
    expect(activeLens(top, lenses)?.key).toBe("top");
    expect(activeLens({ ...top, with_genres: [27] }, lenses)).toBeNull();
  });
});

describe("page title", () => {
  const names = { ...EMPTY_NAMES, providers: { 8: "Netflix", 1899: "Max" } };

  it("reads the default as popular movies", () => {
    expect(browseTitle(movie(), names, null)).toBe("Popular movies");
    expect(browseTitle({ media_type: "tv" }, names, null)).toBe("Popular series");
  });

  it("reads back sort, genres, decade and services", () => {
    const p = movie({
      sort_by: "vote_average.desc",
      with_genres: [27],
      year_gte: 1980,
      year_lte: 1989,
      with_watch_providers: [8],
    });
    expect(browseTitle(p, names, null)).toBe("Top-rated horror movies from the 1980s on Netflix");
  });

  it("joins genres with and/or by match mode and counts unknown names", () => {
    expect(browseTitle(movie({ with_genres: [27, 35] }), names, null)).toBe(
      "Popular horror and comedy movies"
    );
    expect(browseTitle(movie({ with_genres: [27, 35], genre_mode: "any" }), names, null)).toBe(
      "Popular horror or comedy movies"
    );
    expect(browseTitle(movie({ with_watch_providers: [8, 1899, 337] }), names, null)).toBe(
      "Popular movies on 3 services"
    );
    expect(
      browseTitle(movie({ with_original_language: "ko", with_origin_country: "KR" }), names, null)
    ).toBe("Popular movies in Korean from South Korea");
  });
});

describe("filter chips", () => {
  it("one chip per value, each removing only itself", () => {
    const p = movie({ with_genres: [27, 35], without_genres: [16], "vote_average.gte": 7 });
    const chips = filterChips(p, EMPTY_NAMES, null);
    expect(chips.map((c) => c.label)).toEqual(["Horror", "Comedy", "No animation", "Score 7+"]);
    const after = chips[0].remove(p);
    expect(after.with_genres).toEqual([35]);
    expect(after.without_genres).toEqual([16]);
    expect(activeFilterCount(after)).toBe(3);
  });

  it("clear keeps media and sort only", () => {
    expect(clearFilters(movie({ sort_by: "vote_average.desc", with_genres: [1] }))).toEqual({
      media_type: "movie",
      sort_by: "vote_average.desc",
    });
  });
});

describe("browseTitle for series", () => {
  it("names a single status and the miniseries format", () => {
    const names = { ...EMPTY_NAMES, networks: { 49: "HBO" } };
    expect(
      browseTitle(
        { media_type: "tv", with_genres: [18], with_status: "0", with_networks: [49] },
        names,
        null
      )
    ).toBe("Popular drama series still airing on HBO");
    expect(browseTitle({ media_type: "tv", with_type: "2" }, EMPTY_NAMES, null)).toBe(
      "Popular miniseries"
    );
  });
});

describe("score and length ranges (sliders)", () => {
  it("treats the ends of the score scale as no limit", () => {
    expect(setScore(movie(), 0, 10)["vote_average.gte"]).toBeUndefined();
    expect(setScore(movie(), 0, 10)["vote_average.lte"]).toBeUndefined();
    const ranged = setScore(movie(), 6.5, 8);
    expect([ranged["vote_average.gte"], ranged["vote_average.lte"]]).toEqual([6.5, 8]);
    expect(activeFilterCount(setScore(movie(), undefined, 8))).toBe(1);
  });

  it("round-trips a score cap through the URL as max_rating", () => {
    const url = buildBrowseUrl(setScore(movie(), 6.5, 8));
    expect(url).toContain("max_rating=8");
    const back = browseParamsFromSearch(new URLSearchParams(url.split("?")[1]));
    expect([back["vote_average.gte"], back["vote_average.lte"]]).toEqual([6.5, 8]);
    expect(browseParamsFromSearch(new URLSearchParams("max_rating=12"))["vote_average.lte"]).toBeUndefined();
  });

  it("sets a custom length range and drops a zero floor", () => {
    const p = setRuntimeRange(movie(), 0, 95);
    expect(p["with_runtime.gte"]).toBeUndefined();
    expect(p["with_runtime.lte"]).toBe(95);
  });
});
