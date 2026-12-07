import { describe, expect, it } from "vitest";
import { causticsTuning, rainTuning, waterActive } from "./settings";

describe("water settings: caustics (seen through water)", () => {
  it("undefined settings = today's tuning exactly", () => {
    expect(causticsTuning(undefined)).toEqual({ light: 1, displace: 1, timeScale: 1, waveScale: 1, seed: null });
    expect(causticsTuning({})).toEqual(causticsTuning(undefined));
  });

  it("intensity scales the light and the displacement together", () => {
    const t = causticsTuning({ intensity: 1.5 });
    expect(t.light).toBeCloseTo(1.5);
    expect(t.displace).toBeCloseTo(1.5);
    const half = causticsTuning({ intensity: 0.5 });
    expect(half.light).toBeCloseTo(0.5);
    expect(half.displace).toBeCloseTo(0.5);
  });

  it("intensity 0 is inactive and drives everything to 0", () => {
    expect(waterActive({ intensity: 0 })).toBe(false);
    const t = causticsTuning({ intensity: 0 });
    expect(t.light).toBe(0);
    expect(t.displace).toBe(0);
  });

  it("speed maps to a time scale, clamped to the allowed range (never 0)", () => {
    expect(causticsTuning({ speed: 0.25 }).timeScale).toBe(0.25);
    expect(causticsTuning({ speed: 2 }).timeScale).toBe(2);
    expect(causticsTuning({ speed: 0 }).timeScale).toBe(0.25);
    expect(causticsTuning({ speed: 9 }).timeScale).toBe(2);
  });

  it("scale maps to the wavelength multiplier, clamped 0.5-2", () => {
    expect(causticsTuning({ scale: 2 }).waveScale).toBe(2);
    expect(causticsTuning({ scale: 0.1 }).waveScale).toBe(0.5);
  });

  it("seed passes through as an integer; non-finite values fall back to defaults", () => {
    expect(causticsTuning({ seed: 7 }).seed).toBe(7);
    expect(causticsTuning({ seed: 7.9 }).seed).toBe(7);
    const bad = causticsTuning({ intensity: Number.NaN, speed: Number.POSITIVE_INFINITY, scale: Number.NaN, seed: Number.NaN });
    expect(bad).toEqual(causticsTuning(undefined));
  });
});

describe("water settings: rain on glass", () => {
  it("undefined settings = today's tuning exactly", () => {
    expect(rainTuning(undefined)).toEqual({ opacity: 1, amount: 1, haze: 0.07, lens: 1.7, timeScale: 1, size: 1, seed: null });
  });

  it("intensity below 1 fades the layer; above 1 adds water (opacity never exceeds 1)", () => {
    const low = rainTuning({ intensity: 0.5 });
    expect(low.opacity).toBeCloseTo(0.5);
    expect(low.amount).toBe(1);
    const high = rainTuning({ intensity: 1.5 });
    expect(high.opacity).toBe(1);
    expect(high.amount).toBeCloseTo(1.5);
    expect(high.haze).toBeCloseTo(0.07 * 1.5);
  });

  it("intensity 0 is inactive and invisible", () => {
    expect(waterActive({ intensity: 0 })).toBe(false);
    expect(rainTuning({ intensity: 0 }).opacity).toBe(0);
    expect(rainTuning({ intensity: 0 }).haze).toBe(0);
  });

  it("speed scales simulation time; scale scales drop size; seed fixes the layout", () => {
    const t = rainTuning({ speed: 0.25, scale: 2, seed: 42 });
    expect(t.timeScale).toBe(0.25);
    expect(t.size).toBe(2);
    expect(t.seed).toBe(42);
    expect(rainTuning({ speed: -1 }).timeScale).toBe(0.25);
  });

  it("is active by default and at every positive intensity", () => {
    expect(waterActive(undefined)).toBe(true);
    expect(waterActive({ intensity: 0.01 })).toBe(true);
  });
});
