import { describe, expect, it } from "vitest";
import {
  BLACK_HOLE_DEFAULTS,
  DUNE_DEFAULTS,
  parseBlackHoleParams,
  parseDuneParams,
} from "./skin-params";

describe("parseBlackHoleParams", () => {
  it("reproduces today's render when nothing is authored", () => {
    expect(parseBlackHoleParams(undefined)).toEqual(BLACK_HOLE_DEFAULTS);
    expect(parseBlackHoleParams({})).toEqual({ tilt: 5, diskInner: 2.6, diskOuter: 10.5, orbit: 55, stars: 1 });
  });
  it("takes valid values, numeric strings included", () => {
    expect(parseBlackHoleParams({ tilt: 12, diskInner: "3", diskOuter: 9, orbit: "20", stars: "0.45" })).toEqual({
      tilt: 12,
      diskInner: 3,
      diskOuter: 9,
      orbit: 20,
      stars: 0.45,
    });
  });
  it("clamps out-of-range values", () => {
    const p = parseBlackHoleParams({ tilt: 400, diskInner: 0, diskOuter: 99, orbit: -5 });
    expect(p.orbit).toBe(0);
    expect(parseBlackHoleParams({ orbit: 500 }).orbit).toBe(90);
    expect(parseBlackHoleParams({ stars: 9 }).stars).toBe(1.5);
    expect(parseBlackHoleParams({ stars: -1 }).stars).toBe(0);
    expect(p.tilt).toBe(30);
    expect(p.diskInner).toBe(2);
    expect(p.diskOuter).toBe(14);
  });
  it("falls back on junk and never throws", () => {
    expect(parseBlackHoleParams({ tilt: NaN, diskInner: "abc", diskOuter: "", orbit: "far" })).toEqual(
      BLACK_HOLE_DEFAULTS
    );
    expect(parseBlackHoleParams({ tilt: Infinity })).toEqual(BLACK_HOLE_DEFAULTS);
  });
  it("keeps inner below outer", () => {
    const p = parseBlackHoleParams({ diskInner: 5, diskOuter: 6.5 });
    expect(p.diskOuter - p.diskInner).toBeGreaterThanOrEqual(2);
    const q = parseBlackHoleParams({ diskInner: 5, diskOuter: 6 });
    expect(q.diskInner).toBeLessThan(q.diskOuter);
    const r = parseBlackHoleParams({ diskInner: 5 });
    expect(r.diskInner).toBeLessThan(r.diskOuter);
  });
});

describe("parseDuneParams", () => {
  it("defaults to today's cap", () => {
    expect(parseDuneParams(undefined)).toEqual(DUNE_DEFAULTS);
    expect(parseDuneParams({}).grainCap).toBe(10000);
  });
  it("rounds and clamps, never above twice today's cap", () => {
    expect(parseDuneParams({ grainCap: 7000.6 }).grainCap).toBe(7001);
    expect(parseDuneParams({ grainCap: 1e9 }).grainCap).toBe(20000);
    expect(parseDuneParams({ grainCap: -5 }).grainCap).toBe(1000);
  });
  it("falls back on junk", () => {
    expect(parseDuneParams({ grainCap: "lots" }).grainCap).toBe(10000);
    expect(parseDuneParams({ grainCap: NaN }).grainCap).toBe(10000);
  });
});
