import { describe, expect, it } from "vitest";
import { computeStats } from "@/server/db/postgres/social/stats-compute";
import { buildStatsReport, formatRuntime, lastTwelveMonths } from "./report";

describe("lastTwelveMonths", () => {
  it("crosses the year boundary, oldest first", () => {
    const m = lastTwelveMonths("2026-02-10");
    expect(m).toHaveLength(12);
    expect(m[0]).toBe("2025-03");
    expect(m[11]).toBe("2026-02");
  });
});

describe("buildStatsReport", () => {
  const now = new Date("2026-03-15T12:00:00Z");
  const row = (watchedAt: string, over: Record<string, unknown> = {}) => ({
    kind: "movie" as const,
    titleId: 1,
    title: "A",
    runtimeMinutes: 120,
    fallbackRuntimes: [],
    genres: [],
    countries: ["KR"],
    language: "ko",
    year: 1999,
    watchedAt: new Date(watchedAt),
    precision: "DATE" as const,
    isRewatch: false,
    source: "LOGGED" as const,
    ...over,
  });

  it("fills empty months, reads weekdays Monday first, compares the same span of last year", () => {
    const snap = computeStats(
      [
        row("2026-03-14T12:00:00Z"), // Saturday
        row("2026-01-05T12:00:00Z", { titleId: 2 }), // Monday
        row("2025-02-01T12:00:00Z", { titleId: 3 }),
        row("2025-11-01T12:00:00Z", { titleId: 4 }), // after March: not in the same span
      ],
      [],
      { now }
    );
    const r = buildStatsReport(snap);
    expect(r.asOf).toBe("2026-03-15");
    expect(r.months.map((m) => m.count)).toEqual([0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1]);
    expect(r.months[11].label).toBe("Mar");
    expect(r.weekdays[0]).toMatchObject({ label: "Monday", count: 1 });
    // 14 Mar 2026, 1 Feb 2025 and 1 Nov 2025 are all Saturdays.
    expect(r.weekdays[5]).toMatchObject({ label: "Saturday", count: 3 });
    expect(r.peakWeekday).toBe(5);
    expect(r.year).toMatchObject({ year: 2026, watches: 2, hours: 4, previousSamePeriod: 1 });
    expect(r.countries[0]).toMatchObject({ code: "KR", label: "South Korea" });
    expect(r.languages[0].label).toBe("Korean");
    expect(r.totals.days).toBe(0.3);
  });

  it("is empty-safe", () => {
    const r = buildStatsReport(computeStats([], [], { now }));
    expect(r.hasActivity).toBe(false);
    expect(r.peakWeekday).toBeNull();
    expect(r.year).toBeNull();
    expect(r.ratings.averageStars).toBeNull();
  });
});

describe("formatRuntime", () => {
  it("prints hours and minutes", () => {
    expect(formatRuntime(136)).toBe("2h 16m");
    expect(formatRuntime(120)).toBe("2h");
    expect(formatRuntime(52)).toBe("52m");
  });
});
