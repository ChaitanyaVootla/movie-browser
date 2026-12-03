import { describe, expect, it } from "vitest";
import {
  MAX_STATUS_IDS,
  cancelledLabel,
  canonicalIds,
  isCancelledStatus,
  parseStatusQuery,
} from "./series-status";

describe("canonicalIds", () => {
  it("sorts, dedupes and drops junk", () => {
    expect(canonicalIds([30, 4, 30, -1, 0, 1.5, 12])).toBe("4,12,30");
  });
});

describe("parseStatusQuery", () => {
  it("accepts the canonical form", () => {
    expect(parseStatusQuery("?ids=4,12,30")).toEqual({ ok: true, ids: [4, 12, 30] });
  });

  it.each([
    ["unsorted", "?ids=12,4"],
    ["duplicate", "?ids=4,4"],
    ["extra key", "?ids=4&x=1"],
    ["cache buster", "?ids=4&_cb=9"],
    ["leading zero", "?ids=04"],
    ["empty", "?ids="],
    ["no ids", "?"],
    ["letters", "?ids=4,a"],
  ])("rejects %s", (_name, search) => {
    expect(parseStatusQuery(search).ok).toBe(false);
  });

  it("caps the batch", () => {
    const many = Array.from({ length: MAX_STATUS_IDS + 1 }, (_, i) => i + 1).join(",");
    expect(parseStatusQuery(`?ids=${many}`).ok).toBe(false);
    const max = Array.from({ length: MAX_STATUS_IDS }, (_, i) => i + 1).join(",");
    expect(parseStatusQuery(`?ids=${max}`).ok).toBe(true);
  });
});

describe("cancelledLabel", () => {
  it("names the seasons when known", () => {
    expect(cancelledLabel(1)).toBe("Cancelled after 1 season");
    expect(cancelledLabel(3)).toBe("Cancelled after 3 seasons");
    expect(cancelledLabel(null)).toBe("Cancelled");
    expect(cancelledLabel(0)).toBe("Cancelled");
  });
});

describe("isCancelledStatus", () => {
  it("matches TMDB's spelling only", () => {
    expect(isCancelledStatus("Canceled")).toBe(true);
    expect(isCancelledStatus("Ended")).toBe(false);
    expect(isCancelledStatus(null)).toBe(false);
  });
});
