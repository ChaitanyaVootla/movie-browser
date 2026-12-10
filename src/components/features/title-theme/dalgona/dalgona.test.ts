import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { dalgonaScene, TIN } from "./layout";
import { DALGONA_DEFAULTS, parseDalgonaParams } from "./params";
import { makeCrack, nearestOnOutline, nextUnscored, polylineHead, polylineLength, scoreAt, scoredShare, shardsFor, umbrellaOutline } from "./shape";

describe("dalgona params", () => {
  it("defaults, clamps and never throws", () => {
    expect(parseDalgonaParams(undefined)).toEqual(DALGONA_DEFAULTS);
    expect(parseDalgonaParams({ size: 0, cracks: 2.6, x: "0.5", y: null as unknown as number })).toEqual({ size: 0.6, x: 0.5, y: 0.34, cracks: 3 });
  });
});

describe("the pressed umbrella", () => {
  const o = umbrellaOutline();
  it("is one closed line well inside the candy, with no gaps", () => {
    expect(o.length).toBeGreaterThan(100);
    for (const p of o) expect(Math.hypot(p.x, p.y)).toBeLessThan(0.86);
    for (let i = 0; i < o.length; i++) {
      const q = o[(i + 1) % o.length];
      expect(Math.hypot(q.x - o[i].x, q.y - o[i].y)).toBeLessThan(0.08);
    }
    // A canopy above, a hooked handle below.
    expect(Math.min(...o.map((p) => p.y))).toBeLessThan(-0.55);
    expect(Math.max(...o.map((p) => p.y))).toBeGreaterThan(0.55);
  });

  it("scores where the needle runs, once, and knows what is left", () => {
    const scored = new Uint8Array(o.length);
    const hit = nearestOnOutline(o, { x: o[10].x + 0.01, y: o[10].y });
    expect(hit.index).toBe(10);
    expect(hit.dist).toBeLessThan(0.02);
    expect(scoreAt(scored, 10, 1)).toEqual([9, 10, 11]);
    expect(scoreAt(scored, 10, 1)).toEqual([]);
    expect(scoreAt(scored, 0, 1)).toEqual([o.length - 1, 0, 1]);
    expect(scoredShare(scored)).toBeCloseTo(6 / o.length, 6);
    expect(nextUnscored(scored, 9)).toBe(12);
    scored.fill(1);
    expect(nextUnscored(scored, 0)).toBe(-1);
    expect(scoredShare(scored)).toBe(1);
  });
});

describe("cracks and the snap", () => {
  it("a crack runs from the needle both ways to the edge, in short jagged facets", () => {
    for (let seed = 1; seed < 12; seed++) {
      const c = makeCrack({ x: 0.3, y: -0.2 }, createRng(seed));
      expect(c.arms.length).toBeGreaterThanOrEqual(2);
      for (const arm of c.arms.slice(0, 2)) {
        expect(arm[0]).toEqual({ x: 0.3, y: -0.2 });
        const end = arm[arm.length - 1];
        expect(Math.hypot(end.x, end.y)).toBeGreaterThan(1);
        for (let i = 1; i < arm.length; i++) expect(Math.hypot(arm[i].x - arm[i - 1].x, arm[i].y - arm[i - 1].y)).toBeLessThan(0.17);
      }
    }
  });

  it("a crack can be drawn part of the way", () => {
    const pts = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ];
    expect(polylineLength(pts)).toBe(2);
    expect(polylineHead(pts, 1.5)).toEqual([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 0.5 }]);
    expect(polylineHead(pts, 0)).toEqual([{ x: 0, y: 0 }]);
  });

  it("snaps into a piece each side of every crack, together covering the candy", () => {
    const rand = createRng(4);
    const cracks = [makeCrack({ x: 0.4, y: 0.4 }, rand), makeCrack({ x: -0.5, y: 0.2 }, rand), makeCrack({ x: 0.1, y: -0.6 }, rand)];
    const shards = shardsFor(cracks, rand);
    expect(shards.length).toBe(6);
    const area = (poly: { x: number; y: number }[]) => Math.abs(poly.reduce((s, p, i) => s + p.x * poly[(i + 1) % poly.length].y - poly[(i + 1) % poly.length].x * p.y, 0)) / 2;
    // The cells tile the 2.6 x 2.6 square they were cut from.
    expect(shards.reduce((s, sh) => s + area(sh.poly), 0)).toBeCloseTo(2.6 * 2.6, 3);
    for (const s of shards) {
      expect(s.poly.length).toBeGreaterThanOrEqual(3);
      expect(Math.hypot(s.dx, s.dy)).toBeCloseTo(1, 5);
      expect(Math.abs(s.turn)).toBeLessThan(0.08);
    }
    expect(shardsFor([], rand).length).toBe(2);
  });
});

describe("dalgona layout", () => {
  const logo = { left: 48, top: 180, width: 350, height: 180 };
  it("sits upper right of the logo on desktop, about 30% of the hero across, under the navbar", () => {
    const s = dalgonaScene(1425, 540, false, DALGONA_DEFAULTS, logo);
    expect(s.R * 2).toBeGreaterThan(540 * 0.28);
    expect(s.cx - s.R * TIN).toBeGreaterThan(330);
    expect(s.cy - s.R * TIN).toBeGreaterThanOrEqual(64);
    expect(s.cy + s.R * TIN).toBeLessThan(logo.top + logo.height);
  });

  it("goes in the gap left of a centred logo on a phone, clear of it", () => {
    const s = dalgonaScene(390, 420, true, DALGONA_DEFAULTS, { left: 118, top: 190, width: 154, height: 80 });
    expect(s.R * 2).toBeGreaterThanOrEqual(70);
    expect(s.cx + s.R * TIN).toBeLessThan(118 - 8);
    expect(s.cx - s.R * TIN).toBeGreaterThanOrEqual(0);
    expect(s.cy).toBe(230);
  });

  it("goes above a wide phone logo", () => {
    const s = dalgonaScene(390, 420, true, DALGONA_DEFAULTS, { left: 30, top: 200, width: 330, height: 60 });
    expect(s.cy + s.R * TIN).toBeLessThan(200);
    expect(s.R * 2).toBeGreaterThanOrEqual(60);
  });
});
