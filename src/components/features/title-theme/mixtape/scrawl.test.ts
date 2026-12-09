import { describe, expect, it } from "vitest";
import { scrawlWidth, seeded } from "./scrawl";

describe("scrawl", () => {
  it("measures every character of the label lines (unknown ones as a space)", () => {
    for (const vol of [1, 2, 3]) expect(scrawlWidth(`Awesome Mix Vol. ${vol}`)).toBeGreaterThan(8);
    expect(scrawlWidth("?")).toBeCloseTo(scrawlWidth(" "));
  });
  it("its jitter is seeded: the same scrawl on every load", () => {
    const a = seeded(7);
    const b = seeded(7);
    for (let i = 0; i < 5; i++) expect(a()).toBe(b());
  });
});
