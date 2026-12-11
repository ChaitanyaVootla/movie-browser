import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { roseHeight, roseScene } from "./layout";
import { parseRoseParams, ROSE_DEFAULTS } from "./params";
import { attached, BLOOM, createPetals, dropPetal, FLOOR_Y, nextFadeIn, SLOTS, stepPetals } from "./petals";

describe("rose params", () => {
  it("defaults and clamps", () => {
    expect(parseRoseParams(undefined)).toEqual(ROSE_DEFAULTS);
    expect(parseRoseParams({ size: 3, fall: -2, x: "0.5" })).toEqual({ ...ROSE_DEFAULTS, size: 1.5, fall: 0, x: 0.5 });
  });
});

describe("rose layout", () => {
  const logo = { left: 48, top: 200, width: 500, height: 130 };

  it("is big enough to read at 1x", () => {
    expect(roseHeight(540, false, 1) / 540).toBeGreaterThan(0.3);
    expect(roseHeight(420, true, 1)).toBeGreaterThanOrEqual(88);
  });

  it("stands right beside the logo on its baseline, on desktop and on a phone", () => {
    const s = roseScene(1425, 540, false, ROSE_DEFAULTS, logo);
    const right = logo.left + logo.width;
    expect(s.x - s.H * 0.28).toBeGreaterThan(right);
    expect(s.x - s.H * 0.28 - right).toBeLessThan(s.H * 0.15);
    expect(s.y).toBe(logo.top + logo.height);
    const p = roseScene(390, 420, true, ROSE_DEFAULTS, { left: 65, top: 190, width: 260, height: 62 });
    expect(p.y).toBe(252);
    expect(p.x - p.H * 0.28).toBeGreaterThanOrEqual(325);
    expect(p.x + p.H * 0.28).toBeLessThanOrEqual(390);
    // No margin beside a full-width wordmark: the seam above it.
    expect(roseScene(390, 420, true, ROSE_DEFAULTS, { left: 10, top: 200, width: 370, height: 70 }).y).toBeLessThan(200);
    expect(Number.isFinite(roseScene(1425, 540, false, ROSE_DEFAULTS, null).x)).toBe(true);
  });
});

describe("rose petals", () => {
  it("a dropped petal sways down slowly and comes to rest on the plinth", () => {
    const petals = createPetals();
    const rng = createRng(3);
    const p = dropPetal(petals, rng);
    expect(p).not.toBeNull();
    if (!p) return;
    expect(attached(petals)).toBe(SLOTS.length - 1);
    let t = 0;
    let prevY = p.y;
    let minX = p.x;
    let maxX = p.x;
    while (p.state === "falling" && t < 30) {
      stepPetals(petals, 1 / 60);
      expect(p.y).toBeGreaterThanOrEqual(prevY - 1e-9);
      expect(p.y - prevY).toBeLessThan(0.006);
      prevY = p.y;
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      expect(Math.abs(p.x)).toBeLessThan(0.19);
      t += 1 / 60;
    }
    expect(p.state).toBe("lying");
    expect(t).toBeGreaterThan(2);
    expect(t).toBeLessThan(8);
    expect(maxX - minX).toBeGreaterThan(0.02);
    expect(p.y).toBeGreaterThan(BLOOM.y);
    expect(p.y).toBeLessThanOrEqual(FLOOR_Y);
    expect(Math.abs(p.x)).toBeLessThanOrEqual(0.13);
  });

  it("a petal on the plinth fades in time, and the bloom has it back", () => {
    const petals = createPetals();
    const p = dropPetal(petals, createRng(5));
    if (!p) throw new Error("no petal");
    for (let i = 0; i < 600 && p.state === "falling"; i++) stepPetals(petals, 1 / 60);
    expect(nextFadeIn(petals)).toBeGreaterThan(30);
    expect(stepPetals(petals, 1 / 60)).toBe(false);
    for (let i = 0; i < 60 * 60 && p.state !== "on"; i++) stepPetals(petals, 1 / 20);
    expect(p.state).toBe("on");
    expect(p.alpha).toBe(1);
    expect(attached(petals)).toBe(SLOTS.length);
    expect(nextFadeIn(petals)).toBe(Infinity);
  });

  it("gives what it has and then no more", () => {
    const petals = createPetals();
    const rng = createRng(9);
    for (let i = 0; i < SLOTS.length; i++) expect(dropPetal(petals, rng)).not.toBeNull();
    expect(dropPetal(petals, rng)).toBeNull();
    expect(attached(petals)).toBe(0);
  });
});
