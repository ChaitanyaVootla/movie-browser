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

  it("stands right beside the logo on desktop, on its baseline", () => {
    const s = eggScene(1425, 540, false, ALIEN_EGG_DEFAULTS, logo);
    const right = logo.left + logo.width;
    expect(s.x - s.H * 0.4).toBeGreaterThan(right);
    // Beside it, not off in the picture: within a fifth of an egg of the last letter.
    expect(s.x - s.H * 0.4 - right).toBeLessThan(s.H * 0.2);
    expect(s.y).toBe(logo.top + logo.height);
  });

  it("on a phone stands in the margin right of the wordmark, on its baseline, when it fits", () => {
    const word = { left: 62, top: 185, width: 266, height: 30 };
    const s = eggScene(390, 420, true, ALIEN_EGG_DEFAULTS, word);
    expect(s.y).toBe(215);
    expect(s.x - s.H * 0.43).toBeGreaterThanOrEqual(327);
    expect(s.x + s.H * 0.4).toBeLessThanOrEqual(390);
    expect(s.H).toBeGreaterThanOrEqual(62);
    // A wordmark that fills the width leaves no margin: the seam above the logo instead.
    const wide = eggScene(390, 420, true, ALIEN_EGG_DEFAULTS, { left: 20, top: 190, width: 350, height: 30 });
    expect(wide.y).toBeLessThan(190);
  });

  it("stands clear of text level with it", () => {
    const free = eggScene(1425, 540, false, ALIEN_EGG_DEFAULTS, logo);
    const pushed = eggScene(1425, 540, false, ALIEN_EGG_DEFAULTS, logo, 624);
    expect(pushed.x - pushed.H * 0.5).toBeGreaterThan(624);
    expect(pushed.y).toBe(free.y);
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
