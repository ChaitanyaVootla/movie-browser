import { describe, expect, it } from "vitest";
import { createRng, FrostSim, type Field } from "./grow";
import { frostLayout } from "./layout";
import { FROST_DEFAULTS } from "./params";

const LOGO = { left: 48, top: 206, width: 499, height: 125 };
const META = { left: 48, top: 362, width: 155, height: 146 };

function desk(seed = 7) {
  const lay = frostLayout({ width: 1425, height: 540, phone: false, logo: LOGO, meta: META, params: FROST_DEFAULTS });
  const sim = new FrostSim(lay.field, createRng(seed));
  for (const s of lay.seeds) sim.addStem(s);
  return { lay, sim };
}

function inRect(x: number, y: number, r: { left: number; top: number; width: number; height: number }): boolean {
  return x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height;
}

describe("FrostSim growth", () => {
  it("grows from points: the first frames lay only a few short segments", () => {
    const { sim } = desk();
    sim.step(1 / 60);
    sim.step(1 / 60);
    expect(sim.segs.length).toBeLessThan(12);
    expect(sim.segs.every((s) => Math.hypot(s.x1 - s.x0, s.y1 - s.y0) <= 2.01)).toBe(true);
  });

  it("branches into ferns and stops within about five seconds", () => {
    const { sim } = desk();
    let t = 0;
    while (sim.active() && t < 12) {
      sim.step(1 / 60);
      t += 1 / 60;
    }
    expect(sim.active()).toBe(false);
    expect(t).toBeGreaterThan(3);
    expect(t).toBeLessThan(7.5);
    const gens = new Set(sim.branches.map((b) => b.gen));
    expect(gens.has(2)).toBe(true);
    expect(sim.segs.length).toBeGreaterThan(800);
    expect(sim.segs.length).toBeLessThan(12000);
  });

  it("stems are thicker than tips", () => {
    const { sim } = desk();
    sim.complete();
    const stem = sim.segs.filter((s) => sim.branches[s.b]?.gen === 0);
    const fine = sim.segs.filter((s) => sim.branches[s.b]?.gen === 2);
    const mean = (a: typeof stem) => a.reduce((m, s) => m + s.w, 0) / Math.max(1, a.length);
    expect(mean(stem)).toBeGreaterThan(mean(fine) * 2);
  });

  it("never enters the meta row, never passes the reach, thins under the logo", () => {
    const { sim, lay } = desk(3);
    sim.complete();
    const zone = lay.field.blocked[0];
    expect(zone).toBeDefined();
    for (const s of sim.segs) {
      expect(s.x1).toBeLessThanOrEqual(lay.field.xMax);
      if (zone) expect(inRect(s.x1, s.y1, zone)).toBe(false);
    }
    const under = sim.segs.filter((s) => inRect(s.x1, s.y1, { left: 70, top: 220, width: 450, height: 90 }));
    expect(under.length).toBeGreaterThan(0);
    expect(Math.max(...under.map((s) => s.a))).toBeLessThan(0.36);
  });

  it("melts the outer part tips first and regrows it", () => {
    const { sim } = desk(11);
    sim.complete();
    const before = sim.segs.length;
    const n = sim.beginMelt(0.65);
    expect(n).toBeGreaterThan(before * 0.1);
    expect(n).toBeLessThan(before * 0.75);
    sim.endMelt();
    expect(sim.segs.length).toBe(before - n);
    expect(sim.active()).toBe(true);
    sim.complete();
    expect(sim.segs.length).toBeGreaterThan((before - n) * 1.15);
  });

  it("a pointer crystal grows from its point and melts entirely", () => {
    const field: Field = { width: 600, height: 400, xMax: 500, yMin: 0, yMax: 396, blocked: [], thin: [], scale: 1 };
    const sim = new FrostSim(field, createRng(5));
    sim.seedCrystal(200, 200, 43, 1.2);
    sim.step(1 / 60);
    const r0 = Math.max(0, ...sim.segs.map((s) => Math.hypot(s.x1 - 200, s.y1 - 200)));
    expect(r0).toBeLessThan(6);
    sim.complete();
    const r1 = Math.max(...sim.segs.map((s) => Math.hypot(s.x1 - 200, s.y1 - 200)));
    expect(r1).toBeGreaterThan(25);
    expect(r1).toBeLessThan(60);
    expect(sim.pointerSegs).toBe(sim.segs.length);
    sim.beginMelt(0.65);
    sim.endMelt();
    expect(sim.segs.length).toBe(0);
    expect(sim.pointerSegs).toBe(0);
  });

  it("pointer frost grows over the frost already there", () => {
    const { sim } = desk(9);
    sim.complete();
    const before = sim.segs.length;
    sim.seedCrystal(300, 120, 43, 1.2);
    sim.complete();
    expect(sim.segs.length - before).toBeGreaterThan(120);
  });

  it("does not seed inside a blocked zone", () => {
    const { sim } = desk();
    sim.seedCrystal(100, 420, 20, 2);
    expect(sim.branches.filter((b) => b.pointer)).toHaveLength(0);
  });

  it("scrolling creeps a few stopped tips further", () => {
    const { sim } = desk(2);
    sim.complete();
    const before = sim.segs.length;
    expect(sim.creep(6)).toBeGreaterThan(0);
    sim.complete();
    expect(sim.segs.length).toBeGreaterThan(before);
  });
});

describe("frostLayout", () => {
  it("desktop: seeds on the left or top edge, reach at 45% of the width", () => {
    const lay = frostLayout({ width: 1440, height: 540, phone: false, logo: LOGO, meta: META, params: FROST_DEFAULTS });
    expect(lay.field.xMax).toBeCloseTo(648);
    expect(lay.seeds.length).toBeGreaterThanOrEqual(3);
    for (const s of lay.seeds) expect(s.x === 0 || s.y === 0).toBe(true);
    expect(lay.burstR / lay.seedR).toBeCloseTo(2);
  });

  it("phone: starts at the top of the title block, from the left edge", () => {
    const lay = frostLayout({
      width: 390,
      height: 430,
      phone: true,
      logo: { left: 65, top: 187, width: 260, height: 65 },
      meta: { left: 117, top: 265, width: 155, height: 135 },
      params: FROST_DEFAULTS,
    });
    expect(lay.field.yMin).toBeGreaterThan(140);
    for (const s of lay.seeds) expect(s.x).toBe(0);
  });

  it("phone: no ice on the tagline (the meta block starts with it), the logo only thinned", () => {
    // The beta phone hero: logo 65..325 x 187..252, the tagline right under it, nearly full width.
    const tagline = { left: 18, top: 262, width: 354, height: 40 };
    const meta = { left: 18, top: 262, width: 354, height: 140 };
    for (const seed of [1, 7, 42]) {
      const lay = frostLayout({ width: 390, height: 430, phone: true, logo: { left: 65, top: 187, width: 260, height: 65 }, meta, params: FROST_DEFAULTS });
      const sim = new FrostSim(lay.field, createRng(seed));
      for (const s of lay.seeds) sim.addStem(s);
      for (let t = 0; t < 12 && sim.active(); t += 1 / 60) sim.step(1 / 60);
      sim.complete();
      expect(sim.segs.length).toBeGreaterThan(40);
      for (const g of sim.segs) {
        expect(inRect(g.x0, g.y0, tagline) || inRect(g.x1, g.y1, tagline)).toBe(false);
      }
    }
  });
});
