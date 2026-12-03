/**
 * Which of a person's credits are "upcoming" and which are "latest". The day is
 * a parameter: the person page is cached for a day, so the component passes the
 * day from `useToday` instead of these helpers reading the clock.
 */
import { describe, expect, it } from "vitest";
import { categorizeCredits, isLatest, isUpcoming } from "./person-credits";

const TODAY = "2026-12-03";

const movie = (id: number, release_date: string) => ({
  id,
  media_type: "movie" as const,
  poster_path: "/p.jpg",
  release_date,
});
const show = (id: number, first_air_date: string, genre_ids: number[] = []) => ({
  id,
  media_type: "tv" as const,
  poster_path: "/p.jpg",
  first_air_date,
  genre_ids,
});

describe("isUpcoming / isLatest", () => {
  it("a credit dated after today is upcoming; one dated today is out", () => {
    expect(isUpcoming(movie(1, "2026-12-04"), TODAY)).toBe(true);
    expect(isUpcoming(movie(1, "2026-12-03"), TODAY)).toBe(false);
    expect(isLatest(movie(1, "2026-12-03"), TODAY)).toBe(true);
    expect(isLatest(movie(1, "2026-12-04"), TODAY)).toBe(false);
  });

  it("latest reaches back 24 months and no further", () => {
    expect(isLatest(movie(1, "2024-12-03"), TODAY)).toBe(true);
    expect(isLatest(movie(1, "2024-12-02"), TODAY)).toBe(false);
  });

  it("an undated credit is neither", () => {
    expect(isUpcoming(movie(1, ""), TODAY)).toBe(false);
    expect(isLatest(movie(1, ""), TODAY)).toBe(false);
  });

  it("uses the first air date for a series", () => {
    expect(isUpcoming(show(2, "2026-12-25"), TODAY)).toBe(true);
    expect(isLatest(show(2, "2026-01-10"), TODAY)).toBe(true);
  });

  it("the same credit moves from upcoming to latest when its day comes", () => {
    const credit = movie(3, "2026-12-16");
    expect(isUpcoming(credit, "2026-12-15")).toBe(true);
    expect(isUpcoming(credit, "2026-12-16")).toBe(false);
    expect(isLatest(credit, "2026-12-16")).toBe(true);
  });
});

describe("categorizeCredits", () => {
  it("sorts upcoming soonest first and latest most recent first, and drops talk shows", () => {
    const { upcoming, latest } = categorizeCredits(
      [
        movie(1, "2027-12-15"),
        movie(2, "2026-12-16"),
        movie(3, "2025-09-30"),
        movie(4, "2026-07-31"),
        movie(5, "1999-03-31"),
        show(6, "2026-11-01", [10767]), // talk show
      ],
      TODAY
    );
    expect(upcoming.map((c) => c.id)).toEqual([2, 1]);
    expect(latest.map((c) => c.id)).toEqual([4, 3]);
  });
});
