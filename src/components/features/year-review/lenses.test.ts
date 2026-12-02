/**
 * The year list drives the routes, the dock's year switcher and the feature
 * registry. These pin the three rules the pages rely on: only a listed year is
 * a page, the switcher steps between neighbours, and a year reads as finished
 * once its calendar year has ended.
 */
import { describe, expect, it } from "vitest";
import { YEARS, adjacentYears, isYearOver, otherYears, parseYear } from "./lenses";

describe("parseYear", () => {
  it("accepts every listed year", () => {
    for (const year of YEARS) expect(parseYear(String(year))).toBe(year);
  });

  it("rejects years that are not listed", () => {
    const newest = Math.max(...YEARS);
    const oldest = Math.min(...YEARS);
    expect(parseYear(String(newest + 1))).toBeNull();
    expect(parseYear(String(oldest - 1))).toBeNull();
  });

  it("rejects other spellings of a listed year, which would be duplicate URLs", () => {
    const year = String(YEARS[0]);
    for (const value of [
      `${year}.0`,
      ` ${year}`,
      `0${year}`,
      `${year}e0`,
      `+${year}`,
      "",
      "best",
    ]) {
      expect(parseYear(value)).toBeNull();
    }
    // Number("0x7E9") is 2025.
    expect(parseYear("0x7E9")).toBeNull();
  });
});

describe("year switcher", () => {
  it("lists the years newest first", () => {
    expect([...YEARS]).toEqual([...YEARS].sort((a, b) => b - a));
  });

  it("steps to the listed neighbours and stops at both ends", () => {
    const ascending = [...YEARS].sort((a, b) => a - b);
    ascending.forEach((year, index) => {
      expect(adjacentYears(year)).toEqual({
        earlier: ascending[index - 1] ?? null,
        later: ascending[index + 1] ?? null,
      });
    });
    expect(adjacentYears(1900)).toEqual({ earlier: null, later: null });
  });

  it("offers every other year, never the current one", () => {
    for (const year of YEARS) {
      const others = otherYears(year);
      expect(others).not.toContain(year);
      expect(others).toHaveLength(YEARS.length - 1);
    }
  });
});

describe("isYearOver", () => {
  it("is false through 31 December and true from 1 January (UTC)", () => {
    expect(isYearOver(2026, new Date("2026-12-02T00:00:00Z"))).toBe(false);
    expect(isYearOver(2026, new Date("2026-12-31T23:59:59Z"))).toBe(false);
    expect(isYearOver(2026, new Date("2027-01-01T00:00:00Z"))).toBe(true);
    expect(isYearOver(2025, new Date("2026-12-02T00:00:00Z"))).toBe(true);
  });
});
