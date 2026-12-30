import { describe, expect, it } from "vitest";
import { CABINETS } from "./cabinets.glsl";
import { ERA_TV_DEFAULTS, parseEraTvParams } from "./params";
import { programme } from "./pictures";
import { placeSet } from "./run-era-tv";
import { BREAK_S, CHANGE_S, SEAM_S, seamAt } from "./seam";
import { onTube, project, SETS, tubeOutline, tubeSd } from "./sets";

describe("the four sets", () => {
  it("each has its own cabinet, tube and shape", () => {
    expect(CABINETS).toHaveLength(SETS.length);
    expect(new Set(CABINETS).size).toBe(4);
    const aspects = SETS.map((s) => (s.tube.w / s.tube.h).toFixed(2));
    expect(new Set(aspects).size).toBe(4);
    expect(SETS.map((s) => s.colour)).toEqual([false, false, true, true]);
    // The older the tube, the rounder.
    const bows = SETS.map((s) => s.tube.bow);
    expect([...bows].sort((a, b) => b - a)).toEqual(bows);
  });
  it("lays its light over the set with its own cover", () => {
    for (const src of CABINETS) expect(src).toContain("if(uBeam>.5)c.a=max(");
  });
  it("fits the square they are drawn in, feet and all", () => {
    for (const { body } of SETS)
      for (const x of [body.left, body.right])
        for (const y of [body.top, body.bottom])
          for (const z of [-0.36, 0.36]) {
            const p = project(x, y, z);
            expect(Math.min(p.x, p.y)).toBeGreaterThan(0);
            expect(Math.max(p.x, p.y)).toBeLessThan(1);
          }
  });
});

describe("the glass", () => {
  it("knows which point of the picture is under the pointer", () => {
    for (const { tube } of SETS)
      for (const [u, v] of [[0, 0], [0.5, -0.4], [-0.8, 0.7]]) {
        const p = project(tube.x + u * tube.w, tube.y + v * tube.h, tube.z);
        const q = onTube(tube, p.x, p.y);
        expect(q.x).toBeCloseTo(u, 1);
        expect(q.y).toBeCloseTo(v, 1);
      }
  });
  it("bows out in the middle of its sides and is cut to its outline", () => {
    for (const { tube } of SETS) {
      expect(tubeSd(tube, tube.w * 0.99, 0)).toBeLessThan(0);
      expect(tubeSd(tube, tube.w * 0.99, tube.h * 0.9)).toBeGreaterThan(0);
      const edge = tubeOutline(tube);
      expect(edge).toHaveLength(72);
      expect(edge[0].x).toBeCloseTo(project(tube.x + tube.w, tube.y, tube.z).x, 2);
    }
  });
});

describe("changing decade", () => {
  it("runs from above the set to below its feet, then tunes in", () => {
    expect(seamAt(0)).toBe(0);
    expect(seamAt(BREAK_S)).toBeCloseTo(0);
    expect(seamAt(BREAK_S + SEAM_S)).toBeCloseTo(1);
    expect(seamAt(BREAK_S + SEAM_S * 0.5)).toBeGreaterThan(0.3);
    expect(CHANGE_S).toBeLessThan(2.5);
  });
  it("shows people first, then a card, over and over", () => {
    expect(programme(0)).toEqual({ card: false, since: 0 });
    expect(programme(10).card).toBe(true);
    expect(programme(14.5).card).toBe(false);
  });
});

describe("placing", () => {
  const ink = { left: 48, top: 240, width: 500, height: 84 };
  const ledge = { ink, tops: null, settled: true, width: 1440, height: 540, phone: false };
  it("stands right of the title and left of her", () => {
    const s = placeSet(ledge, 482, 851, 1);
    expect(s).not.toBeNull();
    if (!s) return;
    const mid = s.square.left + s.square.width / 2;
    expect(mid - s.u).toBeGreaterThan(548);
    expect(mid + s.u).toBeLessThan(851);
    expect((s.u * 1.84) / 540).toBeGreaterThan(0.3);
  });
  it("gets smaller, then stays away, when she is close", () => {
    const small = placeSet(ledge, 482, 720, 1);
    expect(small?.u).toBeLessThan(80);
    expect(placeSet(ledge, 482, 620, 1)).toBeNull();
  });
  it("params fall back to the defaults", () => {
    expect(parseEraTvParams(undefined)).toEqual(ERA_TV_DEFAULTS);
    expect(parseEraTvParams({ era: 9 }).era).toBe(3);
  });
});
