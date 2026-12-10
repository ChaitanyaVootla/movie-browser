import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { boltWindow, BOLT_S, jagged, makeBolt, makeSpark, slice } from "./fx";
import { ringLight, lightStops, sourceLight, upperEdges } from "./edges";
import { hammerDims, onHammer, spriteBounds, strapAnchor } from "./shape";

const d = hammerDims(108);

describe("light on the head", () => {
  it("a jagged path keeps its ends", () => {
    const p = jagged(createRng(1), { x: 0, y: 0 }, { x: 100, y: 0 }, 6, 5);
    expect(p[0]).toEqual({ x: 0, y: 0 });
    expect(p[p.length - 1]).toEqual({ x: 100, y: 0 });
    expect(p.length).toBe(7);
  });
  it("the thread runs end to end across the head and stays on it", () => {
    const b = makeBolt(createRng(3), d);
    expect(Math.abs(b.main[0].x - b.main[b.main.length - 1].x)).toBeGreaterThan(d.headW * 0.8);
    for (const p of b.main) expect(Math.abs(p.y)).toBeLessThanOrEqual(d.headH / 2);
    expect(b.lengths[b.lengths.length - 1]).toBeGreaterThan(d.headW);
  });
  it("slices a share of a path", () => {
    const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }];
    expect(slice(pts, [0, 10, 20], 0.25, 0.75)).toEqual([{ x: 5, y: 0 }, { x: 10, y: 0 }, { x: 15, y: 0 }]);
    expect(slice(pts, [0, 10, 20], 0.6, 0.5)).toEqual([]);
  });
  it("the crawl lasts half a second and is gone", () => {
    expect(BOLT_S).toBe(0.5);
    expect(boltWindow(-0.01)).toBeNull();
    expect(boltWindow(0.51)).toBeNull();
    const w = boltWindow(0.25);
    expect(w && w.to > w.from).toBe(true);
  });
  it("sparks start on the head", () => {
    const rng = createRng(9);
    for (let i = 0; i < 50; i++) {
      const s = makeSpark(rng, d, 0);
      expect(onHammer(d, s.pts[0].x, s.pts[0].y, 4)).toBe(true);
      expect(s.life).toBeLessThanOrEqual(0.24);
    }
  });
});

describe("the shape", () => {
  it("fits in its sprite, strap anchor on the pommel", () => {
    const b = spriteBounds(d);
    expect(b.left).toBeLessThan(-d.headW / 2);
    expect(b.top).toBeLessThan(-d.headH / 2 - d.topD - d.handleLen);
    const a = strapAnchor(d);
    expect(a.y).toBeLessThan(-d.headH / 2 - d.handleLen);
  });
});

describe("the logo's light", () => {
  it("marks only the upper edges of strokes", () => {
    const w = 10;
    const h = 10;
    const a = new Uint8ClampedArray(w * h);
    for (let y = 3; y < 8; y++) for (let x = 2; x < 8; x++) a[y * w + x] = 255;
    const m = upperEdges(a, w, h);
    expect(m[3 * w + 4]).toBe(255);
    expect(m[4 * w + 4]).toBeGreaterThan(0);
    expect(m[7 * w + 4]).toBe(0);
    expect(m[2 * w + 4]).toBe(0);
  });
  it("the ring runs out from the landing and fades", () => {
    expect(ringLight(300, 300, 0.01, 400)).toBeGreaterThan(0.8);
    const early = ringLight(100, 300, 0.25, 400);
    const late = ringLight(100, 300, 0.85, 400);
    expect(ringLight(100, 300, 1.2, 400)).toBe(0);
    expect(early + late).toBeGreaterThan(0);
    expect(ringLight(300, 300, 0.8, 400)).toBeLessThan(0.2);
  });
  it("soft sources sum and cap", () => {
    expect(sourceLight(50, [{ x: 50, spread: 20, amount: 0.8 }, { x: 50, spread: 20, amount: 0.8 }])).toBe(1);
    expect(sourceLight(500, [{ x: 50, spread: 20, amount: 1 }])).toBeCloseTo(0);
    const stops = lightStops(100, () => 0.5, 10);
    expect(stops[0].offset).toBe(0);
    expect(stops[stops.length - 1].offset).toBe(1);
  });
});
