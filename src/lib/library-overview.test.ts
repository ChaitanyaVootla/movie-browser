import { describe, expect, it } from "vitest";
import {
  kindAndYear,
  ratedLine,
  relativeDayLabel,
  watchlistRowEntries,
  whenLine,
} from "./library-overview";

const NOW = new Date(2026, 11, 4, 15, 0, 0); // Dec 4 2026, 3pm local

describe("relativeDayLabel", () => {
  it("counts calendar days, not 24h blocks", () => {
    expect(relativeDayLabel(new Date(2026, 11, 4, 23, 59), NOW)).toBe("Today");
    expect(relativeDayLabel(new Date(2026, 11, 5, 0, 1), NOW)).toBe("Tomorrow");
    expect(relativeDayLabel(new Date(2026, 11, 3, 23, 0), NOW)).toBe("Yesterday");
    expect(relativeDayLabel(new Date(2026, 11, 7), NOW)).toBe("in 3 days");
    expect(relativeDayLabel(new Date(2026, 11, 1), NOW)).toBe("3 days ago");
  });

  it("prints a date beyond a week, with the year only when it differs", () => {
    expect(relativeDayLabel(new Date(2026, 2, 4), NOW)).toBe("Mar 4");
    expect(relativeDayLabel(new Date(2025, 2, 4), NOW)).toBe("Mar 4, 2025");
  });

  it("is empty for an unparseable date", () => {
    expect(relativeDayLabel("not a date", NOW)).toBe("");
  });
});

describe("whenLine / ratedLine", () => {
  it("lowercases today/yesterday after the verb, keeps dates as printed", () => {
    expect(whenLine("Watched", new Date(2026, 11, 4), NOW)).toBe("Watched today");
    expect(whenLine("Watched", new Date(2026, 11, 3), NOW)).toBe("Watched yesterday");
    expect(whenLine("Added", new Date(2026, 2, 4), NOW)).toBe("Added Mar 4");
    expect(whenLine("Added", "garbage", NOW)).toBe("Added");
  });

  it("says Liked/Disliked only for thumb-only ratings (no glyph on the card)", () => {
    const at = new Date(2026, 11, 3).toISOString();
    expect(ratedLine({ score: null, liked: false, thumb: 1, ratedAt: at }, NOW)).toBe("Liked yesterday");
    expect(ratedLine({ score: null, liked: false, thumb: -1, ratedAt: at }, NOW)).toBe("Disliked yesterday");
    expect(ratedLine({ score: 8, liked: false, thumb: 1, ratedAt: at }, NOW)).toBe("Rated yesterday");
    expect(ratedLine({ score: null, liked: true, thumb: null, ratedAt: at }, NOW)).toBe("Rated yesterday");
  });
});

describe("kindAndYear", () => {
  it("adds the year when there is one", () => {
    expect(kindAndYear("movie", "2024-05-01")).toBe("Movie · 2024");
    expect(kindAndYear("tv", "")).toBe("Series");
  });
});

describe("watchlistRowEntries", () => {
  const movie = (id: number, addedAt: string) => ({
    id,
    title: `M${id}`,
    poster_path: null,
    backdrop_path: null,
    release_date: "2020-01-01",
    addedAt,
  });
  const show = (id: number, addedAt: string) => ({
    id,
    name: `S${id}`,
    poster_path: null,
    backdrop_path: null,
    first_air_date: "2019-01-01",
    addedAt,
  });

  it("merges movies and shows, newest save first, and caps the row", () => {
    const rows = watchlistRowEntries(
      {
        movies: { newAndUpcoming: [movie(1, "2026-12-01")], collection: [movie(2, "2026-11-01")] },
        series: { returning: [show(3, "2026-12-03")], completed: [show(4, "2026-10-01")] },
      },
      3,
    );
    expect(rows.map((r) => `${r.mediaType}${r.id}`)).toEqual(["tv3", "movie1", "movie2"]);
    expect(rows[0]).toMatchObject({ title: "S3", date: "2019-01-01" });
  });

  it("accepts Date objects for addedAt", () => {
    const rows = watchlistRowEntries({
      movies: { newAndUpcoming: [], collection: [{ ...movie(9, ""), addedAt: new Date(Date.UTC(2026, 0, 15)) }] },
      series: { returning: [], completed: [] },
    });
    expect(rows[0].addedAt).toBe("2026-01-15T00:00:00.000Z");
  });
});

describe("relativeDayLabel with a bare calendar day", () => {
  it("reads YYYY-MM-DD as local midnight (never a day early west of UTC)", () => {
    expect(relativeDayLabel("2026-12-05", NOW)).toBe("Tomorrow");
    expect(relativeDayLabel("2026-12-04", NOW)).toBe("Today");
  });
});
