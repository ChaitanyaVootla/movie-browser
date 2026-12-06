import { describe, it, expect } from "vitest";
import {
  computeStats,
  computeStatsPair,
  effectiveRuntime,
  type StatsEventRow,
  StatsSnapshotSchema,
  type StatsPersonRow,
  type StatsRatingRow,
} from "./stats-compute";

function movieRow(over: Partial<StatsEventRow> = {}): StatsEventRow {
  return {
    kind: "movie",
    titleId: 603,
    title: "The Matrix",
    runtimeMinutes: 136,
    fallbackRuntimes: [],
    genres: ["Action", "Science Fiction"],
    countries: ["US"],
    year: 1999,
    watchedAt: new Date("2026-01-10T12:00:00Z"),
    precision: "DATE",
    isRewatch: false,
    source: "LOGGED",
    ...over,
  };
}

function episodeRow(over: Partial<StatsEventRow> = {}): StatsEventRow {
  return {
    kind: "episode",
    titleId: 1396,
    title: "Breaking Bad",
    runtimeMinutes: null,
    fallbackRuntimes: [47],
    genres: ["Drama"],
    countries: ["US"],
    year: 2008,
    watchedAt: new Date("2026-01-11T12:00:00Z"),
    precision: "DATE",
    isRewatch: false,
    source: "LOGGED",
    ...over,
  };
}

function person(
  tmdbId: number,
  name: string,
  role: StatsPersonRow["role"],
  titleId: number,
  titleKind: StatsPersonRow["titleKind"] = "movie"
): StatsPersonRow {
  return { tmdbId, name, profilePath: "/k.jpg", role, titleKind, titleId };
}

describe("effectiveRuntime", () => {
  it("uses the row runtime when present", () => {
    expect(effectiveRuntime(movieRow())).toBe(136);
  });
  it("falls back to avg(series episode_run_time) — the COALESCE rule", () => {
    expect(effectiveRuntime(episodeRow({ runtimeMinutes: null, fallbackRuntimes: [40, 60] }))).toBe(50);
  });
  it("zero when nothing is known", () => {
    expect(effectiveRuntime(episodeRow({ runtimeMinutes: null, fallbackRuntimes: [] }))).toBe(0);
  });
});

describe("computeStats", () => {
  it("aggregates hours, counts, genres, decades, byMonth", () => {
    const stats = computeStats([movieRow(), episodeRow()], []);
    expect(stats.totalWatches).toBe(2);
    expect(stats.moviesWatched).toBe(1);
    expect(stats.episodesWatched).toBe(1);
    expect(stats.hoursWatched).toBeCloseTo((136 + 47) / 60, 2);
    expect(stats.byMonth["2026-01"]).toBe(2);
    expect(stats.topGenres[0]).toEqual({ name: "Action", count: 1 });
    expect(stats.topDecades.map((d) => d.decade)).toContain("1990s");
    expect(stats.topDecades.map((d) => d.decade)).toContain("2000s");
  });

  it("distinct movie count: rewatches do not double-count titles", () => {
    const stats = computeStats([movieRow(), movieRow({ isRewatch: true })], []);
    expect(stats.moviesWatched).toBe(1);
    expect(stats.totalWatches).toBe(2);
  });

  it("streaks: consecutive UTC days with dated events; UNKNOWN precision excluded", () => {
    const rows = [
      movieRow({ watchedAt: new Date("2026-01-10T12:00:00Z") }),
      movieRow({ watchedAt: new Date("2026-01-11T12:00:00Z") }),
      movieRow({ watchedAt: new Date("2026-01-12T12:00:00Z") }),
      movieRow({ watchedAt: new Date("2026-01-20T12:00:00Z") }),
      movieRow({ watchedAt: null, precision: "UNKNOWN" }),
    ];
    expect(computeStats(rows, []).longestStreakDays).toBe(3);
  });

  it("rewatch champions: count REWATCH events only, never first watches", () => {
    const rows = [
      movieRow(),
      movieRow({ isRewatch: true }),
      movieRow({ isRewatch: true }),
      movieRow({ titleId: 550, title: "Fight Club" }),
    ];
    const stats = computeStats(rows, []);
    expect(stats.rewatches.count).toBe(2);
    // The Matrix was rewatched twice (2 isRewatch events); the first watch
    // doesn't count. Fight Club (watched once, never rewatched) is NOT a champion.
    expect(stats.rewatches.champions).toEqual([
      { kind: "movie", id: 603, title: "The Matrix", posterPath: null, count: 2 },
    ]);
  });

  it("rewatch champions: a series binged once through is NOT a champion", () => {
    // 13 distinct episodes, none flagged isRewatch → 0 rewatches, no champion.
    const rows = Array.from({ length: 13 }, (_, i) =>
      episodeRow({ watchedAt: new Date(`2026-01-${String(i + 1).padStart(2, "0")}T12:00:00Z`) })
    );
    const stats = computeStats(rows, []);
    expect(stats.rewatches.count).toBe(0);
    expect(stats.rewatches.champions).toEqual([]);
  });

  it("country breakdown: aggregates production/origin country CODES", () => {
    const rows = [
      movieRow({ countries: ["US"] }),
      movieRow({ titleId: 1, countries: ["US", "GB"] }),
      episodeRow({ countries: ["KR"] }),
    ];
    const stats = computeStats(rows, []);
    const us = stats.topCountries.find((c) => c.code === "US");
    expect(us?.count).toBe(2);
    expect(stats.topCountries.map((c) => c.code)).toContain("KR");
  });

  it("taste breakdown counts a binged series ONCE, but monthly activity per episode", () => {
    // 13 episodes of one Drama/2008/KR series, all watched in Jan 2026.
    const rows = Array.from({ length: 13 }, (_, i) =>
      episodeRow({
        genres: ["Drama"],
        countries: ["KR"],
        year: 2008,
        watchedAt: new Date(`2026-01-${String(i + 1).padStart(2, "0")}T12:00:00Z`),
      })
    );
    const stats = computeStats(rows, []);
    // Taste = distinct titles: the series' genre/decade/country count ONCE, not 13×.
    expect(stats.topGenres).toEqual([{ name: "Drama", count: 1 }]);
    expect(stats.topDecades).toEqual([{ decade: "2000s", count: 1 }]);
    expect(stats.topCountries).toEqual([{ code: "KR", count: 1 }]);
    // Activity + episode/hours counts stay per watch_event (genuine viewing volume).
    expect(stats.episodesWatched).toBe(13);
    expect(stats.byMonth["2026-01"]).toBe(13);
    expect(stats.seriesTouched).toBe(1);
  });

  it("current streak: alive only if the latest watch is today or yesterday", () => {
    const now = new Date("2026-01-13T12:00:00Z");
    // 11th, 12th, 13th consecutive, ending today → streak 3
    const live = computeStats(
      [
        movieRow({ watchedAt: new Date("2026-01-11T12:00:00Z") }),
        movieRow({ watchedAt: new Date("2026-01-12T12:00:00Z") }),
        movieRow({ watchedAt: new Date("2026-01-13T12:00:00Z") }),
      ],
      [],
      { now }
    );
    expect(live.currentStreakDays).toBe(3);
    // latest watch was 3 days ago → lapsed → 0
    const lapsed = computeStats([movieRow({ watchedAt: new Date("2026-01-10T12:00:00Z") })], [], { now });
    expect(lapsed.currentStreakDays).toBe(0);
  });

  it("top actors/directors from people rows", () => {
    const people: StatsPersonRow[] = [
      person(6384, "Keanu Reeves", "actor", 603),
      person(9339, "Lana Wachowski", "director", 603),
    ];
    const stats = computeStats([movieRow()], people);
    expect(stats.topActors[0]).toEqual({ tmdbId: 6384, name: "Keanu Reeves", profilePath: "/k.jpg", count: 1 });
    expect(stats.topDirectors[0]).toEqual({ tmdbId: 9339, name: "Lana Wachowski", profilePath: "/k.jpg", count: 1 });
  });

  it("source filter: excludeImported drops BACKFILL/IMPORT rows (honest Wrapped)", () => {
    const rows = [movieRow(), movieRow({ titleId: 550, title: "Fight Club", source: "IMPORT" })];
    const all = computeStats(rows, []);
    const honest = computeStats(rows, [], { excludeImported: true });
    expect(all.totalWatches).toBe(2);
    expect(honest.totalWatches).toBe(1);
  });
});

describe("computeStatsPair (public vs full privacy split)", () => {
  const privateMovie = movieRow({
    titleId: 999,
    title: "Secret Film",
    genres: ["Romance"],
    countries: ["FR"],
    year: 1971,
    isPrivate: true,
  });
  const rows = [movieRow(), episodeRow(), privateMovie];
  const people: StatsPersonRow[] = [
    person(9339, "Lana Wachowski", "director", 603),
    person(1, "Secret Director", "director", 999),
  ];

  it("FULL includes private watches", () => {
    const { full } = computeStatsPair(rows, people);
    expect(full.moviesWatched).toBe(2);
    expect(full.topGenres.map((g) => g.name)).toContain("Romance");
    expect(full.topDirectors.map((d) => d.name)).toContain("Secret Director");
  });

  it("PUBLIC never contains anything from a private watch", () => {
    const pub = computeStatsPair(rows, people).public;
    expect(pub.moviesWatched).toBe(1);
    expect(pub.totalWatches).toBe(2);
    const json = JSON.stringify(pub);
    for (const leak of ["Romance", "FR", "1970s", "Secret Director", "Secret Film"]) {
      expect(json).not.toContain(leak);
    }
    expect(pub.hoursWatched).toBeCloseTo((136 + 47) / 60, 1);
  });

  it("rows without the flag count as public (backward compatible)", () => {
    const { public: pub } = computeStatsPair([movieRow()], []);
    expect(pub.moviesWatched).toBe(1);
  });
});

function rating(over: Partial<StatsRatingRow> = {}): StatsRatingRow {
  return {
    kind: "movie",
    id: 603,
    title: "The Matrix",
    posterPath: "/m.jpg",
    score: 8,
    liked: false,
    crowd: 7,
    ratedAt: new Date("2026-01-10T12:00:00Z"),
    privateOnly: false,
    ...over,
  };
}

describe("snapshot v2", () => {
  it("validates against its own schema (a v1 row does not)", () => {
    const s = computeStats([movieRow(), episodeRow()], []);
    expect(StatsSnapshotSchema.safeParse(s).success).toBe(true);
    const { v: _v, ...v1 } = s;
    expect(StatsSnapshotSchema.safeParse(v1).success).toBe(false);
  });

  it("people: one count per title per person, matched by kind (a series id never credits a movie)", () => {
    const people = [
      person(1, "Same Id Actor", "actor", 603, "series"), // series 603 was not watched
      person(2, "Bryan Cranston", "actor", 1396, "series"),
      person(2, "Bryan Cranston", "actor", 1396, "series"), // two characters, one title
    ];
    const s = computeStats([movieRow(), episodeRow()], people);
    expect(s.topActors).toEqual([{ tmdbId: 2, name: "Bryan Cranston", profilePath: "/k.jpg", count: 1 }]);
  });

  it("ratings: average, histogram, hearts, crowd delta, top rated first", () => {
    const s = computeStats([movieRow()], [], {
      ratings: [
        rating({ score: 10, crowd: 8, liked: true }),
        rating({ id: 550, title: "Fight Club", score: 6, crowd: 8 }),
        rating({ id: 1, title: "Heart only", score: null, liked: true, crowd: null }),
      ],
    });
    expect(s.ratings.count).toBe(2);
    expect(s.ratings.average).toBe(8);
    expect(s.ratings.histogram[9]).toBe(1);
    expect(s.ratings.histogram[5]).toBe(1);
    expect(s.ratings.loved).toBe(2);
    expect(s.ratings.crowd).toEqual({ titles: 2, delta: 0 });
    expect(s.ratings.topRated.map((t) => t.title)).toEqual(["The Matrix", "Fight Club"]);
  });

  it("public drops private-only ratings and finishes with any private watch", () => {
    const rows = [
      episodeRow({ titleId: 10, title: "Public Show" }),
      episodeRow({ titleId: 20, title: "Mixed Show" }),
      episodeRow({ titleId: 20, title: "Mixed Show", isPrivate: true }),
    ];
    const { full, public: pub } = computeStatsPair(rows, [], {
      ratings: [rating(), rating({ id: 999, title: "Secret Film", privateOnly: true })],
      completedSeriesIds: [10, 20],
    });
    expect(full.seriesCompleted).toBe(2);
    expect(pub.seriesCompleted).toBe(1);
    expect(full.ratings.count).toBe(2);
    expect(pub.ratings.count).toBe(1);
    expect(JSON.stringify(pub.ratings)).not.toContain("Secret Film");
  });

  it("weekday, year, day window, busiest day and first watch", () => {
    const now = new Date("2026-03-01T12:00:00Z");
    const rows = [
      movieRow({ watchedAt: new Date("2026-02-28T20:00:00Z") }), // Saturday
      episodeRow({ watchedAt: new Date("2026-02-28T21:00:00Z") }),
      movieRow({ titleId: 2, watchedAt: new Date("2024-01-01T10:00:00Z") }), // outside the window
    ];
    const s = computeStats(rows, [], { now });
    expect(s.byWeekday[6]).toBe(2);
    expect(s.byYear["2026"]).toEqual({ watches: 2, minutes: 136 + 47, films: 1, episodes: 1 });
    expect(s.byDay).toEqual({ "2026-02-28": 2 });
    expect(s.busiestDay).toEqual({ day: "2026-02-28", count: 2 });
    expect(s.firstWatchedAt).toBe("2024-01-01T10:00:00.000Z");
  });

  it("top shows by episodes, film records, poster wall newest first", () => {
    const rows = [
      movieRow({ posterPath: "/matrix.jpg", watchedAt: new Date("2026-01-01T12:00:00Z") }),
      movieRow({ titleId: 2, title: "Metropolis", year: 1927, runtimeMinutes: 153, posterPath: "/metro.jpg", watchedAt: new Date("2026-01-03T12:00:00Z") }),
      episodeRow({ posterPath: "/bb.jpg", watchedAt: new Date("2026-01-02T12:00:00Z") }),
      episodeRow({ posterPath: "/bb.jpg", watchedAt: new Date("2026-01-04T12:00:00Z") }),
    ];
    const s = computeStats(rows, []);
    expect(s.topSeries[0]).toMatchObject({ id: 1396, episodes: 2, minutes: 94 });
    expect(s.films.longest).toMatchObject({ title: "Metropolis", runtime: 153 });
    expect(s.films.oldest).toMatchObject({ title: "Metropolis", year: 1927 });
    expect(s.films.averageRuntime).toBe(Math.round((136 + 153) / 2));
    expect(s.posterWall.map((p) => p.posterPath)).toEqual(["/bb.jpg", "/metro.jpg", "/matrix.jpg"]);
  });
});
