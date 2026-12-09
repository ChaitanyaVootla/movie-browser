import { describe, expect, it } from "vitest";
import { SNITCH_DEFAULTS, moodTraits, parseSnitchParams } from "./params";

describe("parseSnitchParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseSnitchParams(undefined)).toEqual(SNITCH_DEFAULTS);
    expect(parseSnitchParams({})).toEqual({ mood: 0, size: 1, words: 1 });
  });
  it("takes valid values, numeric strings included", () => {
    expect(parseSnitchParams({ mood: 0.7, size: "1.2", words: 0 })).toEqual({ mood: 0.7, size: 1.2, words: 0 });
  });
  it("clamps out-of-range values", () => {
    expect(parseSnitchParams({ mood: 4, size: 9, words: 7 })).toEqual({ mood: 1, size: 1.6, words: 1 });
    expect(parseSnitchParams({ mood: -1, size: 0, words: -3 })).toEqual({ mood: 0, size: 0.6, words: 0 });
  });
  it("falls back on junk and never throws", () => {
    expect(parseSnitchParams({ mood: NaN, size: "abc", words: "" })).toEqual(SNITCH_DEFAULTS);
    expect(parseSnitchParams({ mood: Infinity })).toEqual(SNITCH_DEFAULTS);
  });
});

describe("moodTraits", () => {
  it("darkens and thins the Snitch as the mood rises", () => {
    const bright = moodTraits(0);
    const dark = moodTraits(1);
    expect(dark.brightness).toBeLessThan(bright.brightness);
    expect(dark.glow).toBeLessThan(bright.glow);
    expect(dark.trail).toBeLessThan(bright.trail);
    expect(dark.absence).toBeGreaterThan(bright.absence);
    expect(dark.firstDelayMs).toBeGreaterThan(bright.firstDelayMs);
    expect(dark.visit).toBeLessThan(bright.visit);
  });
  it("keeps every trait usable at the ends and on junk", () => {
    for (const m of [0, 1, NaN, -5, 5]) {
      const t = moodTraits(m);
      expect(t.brightness).toBeGreaterThan(0.5);
      expect(t.glow).toBeGreaterThan(0);
      expect(t.trail).toBeGreaterThan(0);
    }
    expect(moodTraits(NaN)).toEqual(moodTraits(0));
  });
});
