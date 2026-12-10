import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { idolHeight, idolScene } from "./layout";
import { HELD, SINK, createIdol, grab, sinkAt, stepIdol, tremor } from "./motion";
import { IDOL_DEFAULTS, parseIdolParams } from "./params";

const logo = { left: 70, top: 190, width: 475, height: 200 };
const step = (idol: ReturnType<typeof createIdol>, rand: () => number, dt = 1 / 60) => stepIdol(idol, dt, rand, 1.5, 2, 1);

describe("idol params + layout", () => {
  it("defaults, clamps, never throws", () => {
    expect(parseIdolParams(undefined)).toEqual(IDOL_DEFAULTS);
    expect(parseIdolParams({ size: "2", dust: -1, gap: "?" })).toMatchObject({ size: 1.5, dust: 0, gap: IDOL_DEFAULTS.gap });
  });
  it("is plainly visible at 1x", () => {
    expect(idolHeight(540, false, 1)).toBeGreaterThanOrEqual(540 * 0.18);
    expect(idolHeight(444, true, 1)).toBeGreaterThanOrEqual(50);
  });
  it("desktop: stands right of the logo, clear of it, its head under the navbar", () => {
    const s = idolScene(1425, 540, false, logo, IDOL_DEFAULTS);
    expect(s.x - s.W).toBeGreaterThan(logo.left + logo.width + 20);
    expect(s.x).toBeLessThan(1425 * 0.57);
    expect(s.y - s.H).toBeGreaterThanOrEqual(64);
    expect(s.y).toBeLessThan(logo.top + logo.height);
  });
  it("phone: at the left edge, shrunk if the room above is short", () => {
    const s = idolScene(390, 444, true, { left: 88, top: 190, width: 226, height: 82 }, IDOL_DEFAULTS);
    expect(s.x + s.W).toBeLessThan(95);
    expect(s.x - s.W).toBeGreaterThanOrEqual(4);
    const low = idolScene(390, 444, true, { left: 88, top: 20, width: 226, height: 82 }, IDOL_DEFAULTS);
    expect(low.H).toBeLessThan(s.H);
  });
});

describe("idol motion", () => {
  it("the plate goes down in jerks, monotonically, from 0 to 1", () => {
    let last = 0;
    let flats = 0;
    for (let k = 0; k <= 1.0001; k += 0.01) {
      const v = sinkAt(k);
      expect(v).toBeGreaterThanOrEqual(last - 1e-9);
      if (v - last < 1e-6 && k > 0) flats++;
      last = v;
    }
    expect(sinkAt(0)).toBe(0);
    expect(sinkAt(1)).toBeCloseTo(1);
    expect(flats).toBeGreaterThan(20);
  });
  it("a click lifts it, the plate sinks a finger's width, dust falls, and it is set back by itself", () => {
    const rand = createRng(3);
    const idol = createIdol();
    expect(step(idol, rand)).toBe(false);
    expect(grab(idol, rand)).toBe(true);
    expect(grab(idol, rand)).toBe(false);
    let grains = 0;
    let t = 0;
    for (; t < 1.6; t += 1 / 60) {
      step(idol, rand);
      grains = Math.max(grains, idol.grains.length);
    }
    expect(idol.phase).toBe("held");
    expect(idol.lift).toBeGreaterThan(HELD * 0.9);
    expect(idol.sink).toBeCloseTo(SINK);
    expect(SINK).toBeGreaterThan(0.08);
    expect(SINK).toBeLessThan(0.2);
    expect(grains).toBeGreaterThan(30);
    while (step(idol, rand) && t < 20) t += 1 / 60;
    expect(t).toBeLessThan(10);
    expect(idol.phase).toBe("seated");
    expect(idol.lift).toBe(0);
    expect(idol.sink).toBe(0);
    expect(idol.grains).toHaveLength(0);
  });
  it("a click while it is held sets it down at once", () => {
    const rand = createRng(4);
    const idol = createIdol();
    grab(idol, rand);
    for (let t = 0; t < 2; t += 1 / 60) step(idol, rand);
    expect(idol.phase).toBe("held");
    expect(grab(idol, rand)).toBe(true);
    expect(idol.phase).toBe("lower");
  });
  it("a tremor brings a little dust and a shake, then stillness; never more grains than the cap", () => {
    const rand = createRng(5);
    const idol = createIdol();
    tremor(idol, rand, 1);
    let most = 0;
    let t = 0;
    while (stepIdol(idol, 1 / 60, rand, 1.5, 2, 2) && t < 10) {
      t += 1 / 60;
      most = Math.max(most, idol.grains.length);
    }
    expect(most).toBeGreaterThan(5);
    expect(most).toBeLessThanOrEqual(300);
    expect(t).toBeLessThan(6);
    expect(idol.phase).toBe("seated");
  });
});
