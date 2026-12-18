import { describe, it, expect, vi, beforeEach } from "vitest";

const getSeasonDetails = vi.fn();
vi.mock("@/server/services/tmdb", () => ({
  getMovieDetails: vi.fn(),
  getSeriesDetails: vi.fn(),
  getSeasonDetails: (...a: unknown[]) => getSeasonDetails(...a),
  fetchFromTMDB: vi.fn(),
}));

import { fetchAllSeasonEpisodes, type TmdbSeriesData } from "./tmdb";

type Season = TmdbSeriesData["seasons"][number];
const season = (n: number, count: number, air: string | null = null): Season =>
  ({
    id: 1000 + n,
    season_number: n,
    name: `Season ${n}`,
    overview: "",
    poster_path: null,
    air_date: air,
    episode_count: count,
  }) as Season;

describe("fetchAllSeasonEpisodes", () => {
  beforeEach(() => {
    getSeasonDetails.mockReset();
    getSeasonDetails.mockImplementation(async (_id: number, n: number) => ({
      id: 1000 + n,
      season_number: n,
      name: `Season ${n}`,
      overview: "",
      poster_path: null,
      air_date: "2024-01-01",
      episodes: [{ id: n * 100 + 1, episode_number: 1, name: "Ep 1" }],
    }));
  });

  // Dec 2026 bug: an announced season TMDB lists with 0 episodes (e.g.
  // Severance S3, Wednesday S3) was filtered out here, so the upsert never
  // wrote its row and the series page hid it until TMDB listed episodes,
  // usually right before it aired.
  it("keeps an announced season with zero episodes, as an authoritative empty list", async () => {
    const out = await fetchAllSeasonEpisodes(95396, [season(1, 9), season(2, 10), season(3, 0)]);

    expect(out.map((s) => s.season_number)).toEqual([1, 2, 3]);
    const s3 = out[2];
    expect(s3.episode_count).toBe(0);
    expect(s3.episodes).toEqual([]);
    expect(s3.id).toBe(1003);
    // No per-season TMDB call for a season with nothing to fetch.
    expect(getSeasonDetails).toHaveBeenCalledTimes(2);
    expect(getSeasonDetails).not.toHaveBeenCalledWith(95396, 3);
  });

  it("keeps the input season order", async () => {
    const out = await fetchAllSeasonEpisodes(1, [
      season(0, 0),
      season(1, 3),
      season(2, 0, "2027-03-01"),
    ]);
    expect(out.map((s) => s.season_number)).toEqual([0, 1, 2]);
    expect(out[2].air_date).toBe("2027-03-01");
  });

  it("still leaves a failed season without an episodes array (unknown, not empty)", async () => {
    getSeasonDetails.mockRejectedValueOnce(new Error("429"));
    const out = await fetchAllSeasonEpisodes(1, [season(1, 3), season(2, 0)]);
    expect(out[0].episodes).toBeUndefined();
    expect(out[1].episodes).toEqual([]);
  });
});
