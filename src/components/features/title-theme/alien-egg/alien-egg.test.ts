import { describe, expect, it } from "vitest";
import { halfWidth } from "./draw";
import { eggHeight, eggScene, openFor, stepOpen } from "./layout";
import { ALIEN_EGG_DEFAULTS, parseAlienEggParams } from "./params";
import { litAt } from "./run-alien-egg";

describe("alien-egg params", () => {
  it("defaults and clamps", () => {
    expect(parseAlienEggParams(undefined)).toEqual(ALIEN_EGG_DEFAULTS);
    expect(parseAlienEggParams({ size: 4, x: -1, mist: "0.5", phoneX: "nope" })).toEqual({ ...ALIEN_EGG_DEFAULTS, size: 1.5, x: 0, mist: 0.5 });
  });
});

describe("alien-egg layout", () => {
  const logo = { left: 48, top: 270, width: 500, height: 60 };

  it("is big enough to read at 1x", () => {
    expect(eggHeight(540, false, 1) / 540).toBeGreaterThan(0.2);
    expect(eggHeight(420, true, 1)).toBeGreaterThanOrEqual(78);
  });

  it("stands beside the logo on desktop, never over it", () => {
    const s = eggScene(1425, 540, false, ALIEN_EGG_DEFAULTS, logo);
    expect(s.x - s.H * 0.4).toBeGreaterThan(logo.left + logo.width);
    expect(s.y).toBeGreaterThan(logo.top + logo.height);
    expect(s.y).toBeLessThanOrEqual(540 - 14);
  });

  it("stands in the seam above the logo on a phone", () => {
    const s = eggScene(390, 420, true, ALIEN_EGG_DEFAULTS, { left: 60, top: 190, width: 270, height: 30 });
    expect(s.y).toBeLessThan(190);
    expect(s.x).toBeGreaterThan(195);
  });

  it("stands clear of a tagline that runs wider than the logo", () => {
    const free = eggScene(1425, 540, false, ALIEN_EGG_DEFAULTS, logo);
    const pushed = eggScene(1425, 540, false, ALIEN_EGG_DEFAULTS, logo, 624);
    expect(pushed.x - pushed.H * 0.5).toBeGreaterThan(624);
    expect(pushed.x).toBeGreaterThan(free.x);
    expect(pushed.y).toBe(free.y);
    // Text that stops short of it changes nothing.
    expect(eggScene(1425, 540, false, ALIEN_EGG_DEFAULTS, logo, 300).x).toBe(free.x);
  });

  it("takes an authored place, and works without a logo", () => {
    expect(eggScene(1425, 540, false, { ...ALIEN_EGG_DEFAULTS, x: 0.6, y: 0.8 }, logo)).toMatchObject({ x: 855, y: 432 });
    const s = eggScene(1425, 540, false, ALIEN_EGG_DEFAULTS, null);
    expect(Number.isFinite(s.x + s.y)).toBe(true);
  });
});

describe("alien-egg lips", () => {
  it("open for a near pointer and not for a far one", () => {
    expect(openFor(50, 160)).toBe(1);
    expect(openFor(1000, 160)).toBe(0);
    expect(openFor(300, 160)).toBeGreaterThan(0);
    expect(openFor(300, 160)).toBeLessThan(1);
  });

  it("part slowly and close more slowly, with no snap and no overshoot", () => {
    let o = 0;
    let t = 0;
    let biggest = 0;
    while (o < 1 && t < 20) {
      const next = stepOpen(o, 1, 1 / 60);
      biggest = Math.max(biggest, next - o);
      o = next;
      t += 1 / 60;
    }
    expect(o).toBe(1);
    expect(t).toBeGreaterThan(2);
    expect(t).toBeLessThan(6);
    expect(biggest).toBeLessThan(0.01);
    let c = 0;
    while (o > 0 && c < 20) {
      o = stepOpen(o, 0, 1 / 60);
      c += 1 / 60;
    }
    expect(o).toBe(0);
    expect(c).toBeGreaterThan(t);
  });

  it("the light inside comes up, holds and dies away", () => {
    expect(litAt(-1)).toBe(0);
    expect(litAt(130)).toBeCloseTo(0.5, 1);
    expect(litAt(700)).toBeGreaterThan(0.85);
    expect(litAt(2000)).toBeLessThan(litAt(1200));
    expect(litAt(2700)).toBe(0);
  });

  it("the shell narrows to its mouth", () => {
    expect(halfWidth(0.35)).toBeGreaterThan(halfWidth(0));
    expect(halfWidth(0.95)).toBeLessThan(halfWidth(0.5));
    expect(halfWidth(1)).toBeGreaterThanOrEqual(0);
  });
});
