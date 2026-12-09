import { describe, expect, it } from "vitest";
import { clearDust, createDust, dustBusy, raiseDust, stepDust, type Floor } from "./dust";
import { rng } from "./model";
import { addFront, createWind, scrollWind, stepWind } from "./wind";

const floor: Floor = { left: 480, right: 1420, horizon: 370, ground: 500, nearR: 40, ppm: 89, hazeScale: 1, drift: false };

function setup() {
  const w = createWind(1, 1, rng(1));
  w.frontSpeed = 5 * floor.ppm;
  w.upwindX = floor.left - 40;
  w.span = floor.right - floor.left + 80;
  return { w, d: createDust() };
}

function run(w: ReturnType<typeof setup>["w"], d: ReturnType<typeof setup>["d"], seconds: number, seed = 2, natural = false) {
  const rand = rng(seed);
  for (let t = 0; t < seconds; t += 1 / 60) {
    stepWind(w, 1 / 60, rand, natural);
    stepDust(d, w, floor, 1 / 60, false, rand);
  }
}

describe("desert dust", () => {
  it("a light breeze alone lifts no dust", () => {
    const { w, d } = setup();
    run(w, d, 5);
    expect(d.haze.length).toBe(0);
    expect(d.veil).toBe(0);
    expect(dustBusy(d)).toBe(false);
  });

  it("a gust front raises haze and grit around its leading edge, and thickens the veil", () => {
    const { w, d } = setup();
    addFront(w, floor.left - 40, 1, 3, 2.5);
    run(w, d, 1.2);
    expect(d.haze.length).toBeGreaterThan(8);
    expect(d.grit.length).toBeGreaterThan(10);
    const lead = w.fronts[0].x0 + w.fronts[0].speed * w.fronts[0].t;
    // Most of the fresh haze sits behind the front's edge, none far ahead of it.
    const ahead = d.haze.filter((h) => h.x > lead + 120).length;
    expect(ahead).toBeLessThan(d.haze.length * 0.2);
    expect(d.veil).toBeGreaterThan(0.05);
  });

  it("keeps the dust low: on the floor band, never up in the sky", () => {
    const { w, d } = setup();
    for (let i = 0; i < 4; i++) addFront(w, floor.left - 40, 1, 3.4, 2.5);
    scrollWind(w, 120);
    run(w, d, 2);
    for (const h of d.haze) {
      expect(h.y).toBeGreaterThan(floor.horizon - floor.nearR * 2.2);
      expect(h.y).toBeLessThanOrEqual(floor.ground + 1);
    }
    for (const g of d.grit) expect(g.y).toBeLessThanOrEqual(g.ground);
  });

  it("stays within its caps in the strongest wind", () => {
    const { w, d } = setup();
    for (let i = 0; i < 5; i++) addFront(w, floor.left - 40, 1, 4, 3);
    for (let i = 0; i < 30; i++) scrollWind(w, 200);
    run(w, d, 3);
    expect(d.haze.length).toBeLessThanOrEqual(56);
    expect(d.grit.length).toBeLessThanOrEqual(170);
    expect(d.streaks.length).toBeLessThanOrEqual(12);
  });

  it("the cheap mode drops grit and streaks and cuts the haze", () => {
    const { w, d } = setup();
    for (let i = 0; i < 5; i++) addFront(w, floor.left - 40, 1, 4, 3);
    const rand = rng(5);
    for (let t = 0; t < 2; t += 1 / 60) {
      stepWind(w, 1 / 60, rand, false);
      stepDust(d, w, floor, 1 / 60, true, rand);
    }
    expect(d.grit.length).toBe(0);
    expect(d.streaks.length).toBe(0);
    expect(d.haze.length).toBeLessThanOrEqual(16);
  });

  it("a swipe or click raises a burst under the pointer", () => {
    const { w, d } = setup();
    raiseDust(d, w, floor, 900, 1.2, false, rng(6));
    expect(d.haze.length).toBeGreaterThanOrEqual(6);
    expect(d.grit.length).toBeGreaterThan(10);
    for (const h of d.haze) expect(Math.abs(h.x - 900)).toBeLessThan(floor.nearR * 2);
  });

  it("settles once the wind drops, so the frame loop can stop", () => {
    const { w, d } = setup();
    addFront(w, floor.left - 40, 1, 3, 2);
    run(w, d, 2);
    expect(dustBusy(d)).toBe(true);
    run(w, d, 25);
    expect(dustBusy(d)).toBe(false);
    clearDust(d);
    expect(d.veil).toBe(0);
  });

  it("between gusts the drift keeps a little sand moving (and only when on)", () => {
    const { w, d } = setup();
    const rand = rng(8);
    const on = { ...floor, drift: true };
    for (let t = 0; t < 6; t += 1 / 60) {
      stepWind(w, 1 / 60, rand, false);
      stepDust(d, w, on, 1 / 60, false, rand);
    }
    expect(d.haze.length + d.grit.length).toBeGreaterThan(5);
    expect(d.haze.length).toBeLessThan(25);
    // The cheap mode never drifts.
    const lite = createDust();
    for (let t = 0; t < 6; t += 1 / 60) stepDust(lite, w, on, 1 / 60, true, rand);
    expect(dustBusy(lite)).toBe(false);
  });

  it("the gust front stays low: ankle to knee, not a column", () => {
    const { w, d } = setup();
    addFront(w, floor.left - 40, 1, 4, 3);
    run(w, d, 0.8);
    const fresh = d.haze;
    expect(fresh.length).toBeGreaterThan(3);
    // Centres within ~1.4 tumbleweed radii of the floor line they rise from.
    for (const h of fresh) expect(floor.ground - h.y).toBeLessThan(floor.nearR * 1.4 + (floor.ground - floor.horizon));
    const nearOnes = fresh.filter((h) => h.ppm > floor.ppm * 0.9);
    for (const h of nearOnes) expect(floor.ground - h.y).toBeLessThan(floor.nearR * 1.6);
  });
});
