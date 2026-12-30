import { describe, expect, it } from "vitest";
import { cutFacets, edgeNormals, OUTLINE, ringStones, TABLE_Z } from "./cut";
import { PENDANT, placeHeart } from "./layout";
import { brush, createNecklace, lookOf, REST_YAW, slip, stepNecklace } from "./motion";
import { OCEAN_HEART_DEFAULTS, parseOceanHeartParams } from "./params";

const ROOM = { drop: 62, toWater: 100, unit: 60 };
const run = (n: ReturnType<typeof createNecklace>, seconds: number) => {
  const seen = new Set<string>();
  let splashes = 0;
  let moving = true;
  for (let i = 0; i < 60 * seconds && moving; i++) {
    const r = stepNecklace(n, 1 / 60, ROOM);
    seen.add(n.phase);
    if (r.splash) splashes++;
    moving = r.moving;
  }
  return { seen, splashes, moving };
};

describe("the cut", () => {
  it("half of the heart is convex, so the facets can bound it", () => {
    const n = edgeNormals();
    for (let i = 1; i < n.length; i++) expect(n[i - 1][0] * n[i][1] - n[i - 1][1] * n[i][0]).toBeGreaterThan(0);
  });
  it("the stone's middle is inside every facet and the table is on top", () => {
    for (const [x, y, z, d] of cutFacets()) {
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 5);
      expect(x * 0.4 + y * 0 + z * (TABLE_Z * 0.5)).toBeLessThan(d);
    }
  });
  it("the ring goes from the tip to the cleft without big gaps", () => {
    const r = ringStones();
    expect(r[0].x).toBe(0);
    expect(r[r.length - 1].x).toBeCloseTo(0, 5);
    expect(r[0].y).toBeLessThan(OUTLINE[0][1]);
    for (let i = 1; i < r.length; i++) expect(Math.hypot(r[i].x - r[i - 1].x, r[i].y - r[i - 1].y)).toBeLessThan(r[i].r * 2.5);
  });
});

describe("the necklace", () => {
  it("slips, falls, sinks out of sight and hangs there again", () => {
    const n = createNecklace();
    expect(slip(n)).toBe(true);
    expect(slip(n)).toBe(false);
    const { seen, splashes, moving } = run(n, 30);
    expect([...seen]).toEqual(["slip", "fall", "sink", "gone", "return", "hang"]);
    expect(splashes).toBe(1);
    expect(moving).toBe(false);
    expect(n.yaw.x).toBeCloseTo(REST_YAW, 1);
    expect(lookOf(n)).toEqual({ scale: 1, opacity: 1, deep: 0 });
  });
  it("a hand passing by swings it but never turns it edge-on", () => {
    const n = createNecklace();
    let far = 0;
    for (let i = 0; i < 240; i++) {
      brush(n, 1, 3000, 20);
      stepNecklace(n, 1 / 60, ROOM);
      far = Math.max(far, Math.abs(n.yaw.x));
    }
    expect(Math.abs(n.swing.x)).toBeGreaterThan(0.05);
    expect(far).toBeLessThan(1.25);
  });
});

describe("placing and params", () => {
  const ledge = { tops: null, settled: true };
  it("hangs beside the logo, inside the hero, over its water", () => {
    const s = placeHeart({ ...ledge, ink: { left: 48, top: 233, width: 425, height: 91 }, width: 1440, height: 540, phone: false }, 1);
    expect(s.cup.x - s.unit * 1.17).toBeGreaterThan(473);
    expect(s.cup.y + s.drop).toBeLessThan(s.water);
    expect(s.water).toBeLessThan(540);
    const p = placeHeart({ ...ledge, ink: { left: 85, top: 187, width: 221, height: 47 }, width: 390, height: 435, phone: true }, 1);
    expect(p.cup.x + p.unit * 1.17).toBeLessThan(390);
  });
  it("moves out past a tagline that reaches under it, and only then", () => {
    const l = { ...ledge, ink: { left: 48, top: 233, width: 425, height: 91 }, width: 1440, height: 540, phone: false };
    const usual = placeHeart(l, 1);
    expect(placeHeart(l, 1, { left: 60, top: 345, width: 380, height: 20 })).toEqual(usual);
    const long = placeHeart(l, 1, { left: 60, top: 345, width: 500, height: 20 });
    expect(long.cup.x - long.unit * PENDANT.halfWidth).toBeGreaterThan(560);
    expect(long.rail.x - long.rail.run).toBe(usual.rail.x);
  });
  it("params fall back to the defaults", () => {
    expect(parseOceanHeartParams({ size: "x" })).toEqual(OCEAN_HEART_DEFAULTS);
  });
});
