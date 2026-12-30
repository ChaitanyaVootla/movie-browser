import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { BURP_AT, createDrips, DONE_AT, lipY, OPEN_AT, poseAt, stepDrips, stepDrops } from "./motion";
import { parsePortalParams, PORTAL_DEFAULTS } from "./params";
import { HIM, placeSpots } from "./run-portal";
import { ASPECT, DRIPS } from "./shader";

describe("the click", () => {
  it("slaps shut flat, is gone, then overshoots open", () => {
    expect(poseAt(0.125).sy).toBeLessThan(0.15);
    expect(poseAt(0.125).sx).toBeGreaterThan(1.1);
    expect(poseAt(0.35).sx).toBe(0);
    expect(poseAt(OPEN_AT + 0.2).sy).toBeGreaterThan(1.1);
    expect(poseAt(OPEN_AT + 0.04).splat).toBeGreaterThan(0.7);
  });
  it("opens its throat for the burp and ends where it rests", () => {
    expect(poseAt(BURP_AT + 0.06).gape).toBeGreaterThan(0.7);
    const [end, rest] = [poseAt(DONE_AT), poseAt(null)];
    for (const k of ["sx", "sy", "splat", "gape", "glow"] as const) expect(end[k]).toBeCloseTo(rest[k], 1);
  });
});

describe("the slime", () => {
  it("creeps, lets go one drop at a time and starts again", () => {
    const rng = createRng(5);
    const drips = createDrips(rng);
    expect(drips).toHaveLength(DRIPS);
    let fell = 0;
    for (let t = 0; t < 40; t += 0.05) {
      for (const d of stepDrips(drips, 0.05, rng)) {
        fell++;
        expect(d.y).toBeLessThan(lipY(d.x) - 0.2);
      }
      for (const d of drips) {
        expect(d.len).toBeGreaterThanOrEqual(0);
        expect(d.len).toBeLessThan(0.7);
        expect(Math.abs(d.x)).toBeLessThan(ASPECT);
      }
    }
    expect(fell).toBeGreaterThan(4);
    expect(fell).toBeLessThan(80);
  });
  it("falls off the stage", () => {
    let drops = [{ x: 0, y: 0, vx: 10, vy: 0, r: 5 }];
    for (let i = 0; i < 90; i++) drops = stepDrops(drops, 1 / 60, 1000, 300);
    expect(drops).toHaveLength(0);
  });
});

describe("placing", () => {
  const ink = { left: 48, top: 174, width: 500, height: 150 };
  it("keeps every spot right of the title and the tagline, inside the hero", () => {
    const spots = placeSpots({ ink, tops: null, settled: true, width: 1440, height: 540, phone: false }, 584, 1071, 1);
    expect(spots).toHaveLength(3);
    for (const s of spots) {
      expect(s.x - s.u * ASPECT).toBeGreaterThan(584);
      expect(s.y - s.u).toBeGreaterThan(64);
      expect(s.y + s.u).toBeLessThan(500);
    }
    expect((spots[0].u * 2) / 540).toBeGreaterThan(0.3);
  });
  it("keeps off him when the page is narrow", () => {
    const at = (himX: number) => placeSpots({ ink, tops: null, settled: true, width: 1024, height: 460, phone: false }, 584, himX, 1);
    expect(at(770).length).toBeGreaterThan(1);
    for (const s of at(770)) expect(s.x + s.u * ASPECT).toBeLessThan(770);
    expect(at(700)).toHaveLength(0);
  });
  it("stays over the picture on a phone", () => {
    for (const s of placeSpots({ ink: { left: 65, top: 187, width: 260, height: 78 }, tops: null, settled: true, width: 390, height: 466, phone: true }, 0, 240, 1)) {
      expect(s.y + s.u).toBeLessThan(187);
      expect(s.x + s.u * ASPECT).toBeLessThan(390 * HIM);
      expect(s.x - s.u * ASPECT).toBeGreaterThan(5);
      expect(s.u * 2).toBeGreaterThan(55);
    }
  });
  it("params fall back to the defaults", () => {
    expect(parsePortalParams(undefined)).toEqual(PORTAL_DEFAULTS);
  });
});
