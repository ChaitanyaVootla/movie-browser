import { describe, expect, it } from "vitest";
import { DOODLES_DEFAULTS, parseDoodlesParams } from "./params";

describe("parseDoodlesParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseDoodlesParams(undefined)).toEqual(DOODLES_DEFAULTS);
    expect(parseDoodlesParams({})).toEqual(DOODLES_DEFAULTS);
  });

  it("takes valid values, numeric strings included", () => {
    expect(parseDoodlesParams({ size: 1.2, count: "2", phoneCount: 1, swapMin: "8", swapMax: 30, boilMs: 120 })).toEqual({
      size: 1.2,
      count: 2,
      phoneCount: 1,
      swapMin: 8,
      swapMax: 30,
      boilMs: 120,
    });
  });

  it("clamps out-of-range values and ignores garbage", () => {
    const p = parseDoodlesParams({ size: 9, count: 0, phoneCount: "x", swapMin: 1, swapMax: 900, boilMs: "NaN" });
    expect(p).toEqual({ size: 1.4, count: 1, phoneCount: DOODLES_DEFAULTS.phoneCount, swapMin: 6, swapMax: 60, boilMs: 150 });
  });

  it("never lets the swap range run backwards", () => {
    const p = parseDoodlesParams({ swapMin: 30, swapMax: 10 });
    expect(p.swapMax).toBeGreaterThanOrEqual(p.swapMin);
  });

  it("rounds counts to whole doodles", () => {
    expect(parseDoodlesParams({ count: 2.6 }).count).toBe(3);
  });
});
