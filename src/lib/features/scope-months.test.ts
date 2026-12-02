/**
 * The months of a country or language page. Two rules the page's copy depends
 * on: a month's number is exactly TMDB's total for that month's call (it was a
 * sample once, "4 of 29", which said nothing), and a month that has not begun
 * makes no TMDB call at all.
 */
import { describe, expect, it, vi } from "vitest";
import { loadMonths, monthRanges, type MonthRange } from "./scope-months";

describe("monthRanges", () => {
  it("covers a finished year with twelve whole months", () => {
    const ranges = monthRanges(2024, "2026-12-03");
    expect(ranges).toHaveLength(12);
    expect(ranges[0]).toEqual({ index: 0, from: "2024-01-01", to: "2024-01-31" });
    // A leap year's February.
    expect(ranges[1]).toEqual({ index: 1, from: "2024-02-01", to: "2024-02-29" });
    expect(ranges[11]).toEqual({ index: 11, from: "2024-12-01", to: "2024-12-31" });
    expect(monthRanges(2025, "2026-12-03")[1]?.to).toBe("2025-02-28");
  });

  it("cuts the running month at today and leaves later months out", () => {
    const ranges = monthRanges(2026, "2026-06-15");
    expect(ranges.slice(0, 5).every((range) => range !== null)).toBe(true);
    expect(ranges[5]).toEqual({ index: 5, from: "2026-06-01", to: "2026-06-15" });
    expect(ranges.slice(6)).toEqual([null, null, null, null, null, null]);
  });

  it("counts a month from its first day", () => {
    expect(monthRanges(2026, "2026-12-01")[11]).toEqual({
      index: 11,
      from: "2026-12-01",
      to: "2026-12-01",
    });
    expect(monthRanges(2026, "2026-11-30")[11]).toBeNull();
  });

  it("has no months at all for a year that has not begun", () => {
    expect(monthRanges(2027, "2026-12-03")).toEqual(new Array(12).fill(null));
  });
});

describe("loadMonths", () => {
  it("gives each month exactly the total TMDB answered for its call", async () => {
    // A fake TMDB: January has 61 films, February 48, and so on by month index.
    const totals = [61, 48, 70, 55, 62, 58, 66, 74, 59, 81, 77, 23];
    const fetchMonth = vi.fn(async (range: MonthRange) => ({
      total_results: totals[range.index] ?? 0,
      // One page is twenty films at most, whatever the total.
      results: Array.from({ length: Math.min(20, totals[range.index] ?? 0) }, (_, n) => ({
        id: range.index * 100 + n,
      })),
    }));
    const months = await loadMonths(2024, "2026-12-03", fetchMonth);
    expect(fetchMonth).toHaveBeenCalledTimes(12);
    expect(months.map((month) => month.total)).toEqual(totals);
    // The count is the total, never the number of films on the page that came back.
    expect(months[0]?.items).toHaveLength(20);
    expect(months[0]?.total).toBe(61);
    expect(months.reduce((sum, month) => sum + month.total, 0)).toBe(
      totals.reduce((sum, total) => sum + total, 0)
    );
  });

  it("asks only about the months that have begun, each with its own date range", async () => {
    const asked: MonthRange[] = [];
    const months = await loadMonths(2026, "2026-03-10", async (range) => {
      asked.push(range);
      return { total_results: 10, results: [range.index] };
    });
    expect(asked.map((range) => range.index)).toEqual([0, 1, 2]);
    expect(asked[2]).toEqual({ index: 2, from: "2026-03-01", to: "2026-03-10" });
    // Twelve entries all the same: the months not asked about answer zero.
    expect(months).toHaveLength(12);
    expect(months.slice(0, 3).map((month) => month.total)).toEqual([10, 10, 10]);
    expect(months.slice(3).every((month) => month.total === 0 && month.items.length === 0)).toBe(
      true
    );
  });

  it("makes no call for a year that has not begun", async () => {
    const fetchMonth = vi.fn(async () => ({ total_results: 99, results: [1] }));
    const months = await loadMonths(2027, "2026-12-03", fetchMonth);
    expect(fetchMonth).not.toHaveBeenCalled();
    expect(months.every((month) => month.total === 0)).toBe(true);
  });
});
