import { describe, expect, it } from "vitest";
import { parseRingParams, ringTraits, RING_DEFAULTS } from "./params";

describe("parseRingParams", () => {
  it("defaults to the cold Fellowship Ring", () => {
    expect(parseRingParams(undefined)).toEqual(RING_DEFAULTS);
    expect(parseRingParams({})).toEqual({ mood: 0 });
  });

  it("reads numbers and numeric strings, and clamps", () => {
    expect(parseRingParams({ mood: 0.5 }).mood).toBe(0.5);
    expect(parseRingParams({ mood: "1" }).mood).toBe(1);
    expect(parseRingParams({ mood: 4 }).mood).toBe(1);
    expect(parseRingParams({ mood: -2 }).mood).toBe(0);
  });

  it("never throws on junk", () => {
    expect(parseRingParams({ mood: "hot" }).mood).toBe(0);
    expect(parseRingParams({ mood: "" }).mood).toBe(0);
    expect(parseRingParams({ mood: Number.NaN }).mood).toBe(0);
    expect(parseRingParams({ mood: Number.POSITIVE_INFINITY }).mood).toBe(0);
  });
});

describe("ringTraits", () => {
  it("heats with the mood: cold, an ember line, smouldering", () => {
    expect(ringTraits(0).baseHeat).toBe(0);
    expect(ringTraits(0.5).baseHeat).toBeGreaterThan(0.1);
    expect(ringTraits(1).baseHeat).toBeGreaterThan(ringTraits(0.5).baseHeat);
  });

  it("shimmers and lands red only toward Return of the King", () => {
    expect(ringTraits(0).shimmer).toBe(0);
    expect(ringTraits(0.5).shimmer).toBe(0);
    expect(ringTraits(1).shimmer).toBe(1);
    expect(ringTraits(1).landingFlash).toBe(1);
    expect(ringTraits(0).landingFlash).toBe(0);
  });

  it("blazes sooner at mood 1, and survives junk", () => {
    expect(ringTraits(1).wake).toBeGreaterThan(ringTraits(0).wake);
    expect(ringTraits(1).blaze).toBeGreaterThan(ringTraits(0).blaze);
    expect(ringTraits(Number.NaN)).toEqual(ringTraits(0));
  });
});
