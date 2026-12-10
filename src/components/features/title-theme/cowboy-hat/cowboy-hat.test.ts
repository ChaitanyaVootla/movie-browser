import { describe, expect, it } from "vitest";
import { hatScene, hatSize, highestIn } from "./layout";
import { blow, createHat, hatPose, stepHat, targetPerch, toss } from "./motion";
import { HAT_DEFAULTS, parseHatParams } from "./params";

const tops = new Float32Array(200).fill(Infinity);
for (let i = 4; i < 60; i++) tops[i] = 20; // T
for (let i = 80; i < 120; i++) tops[i] = 10 + Math.abs(i - 100) * 0.3; // O
for (let i = 140; i < 196; i++) tops[i] = 16; // Y
const ledge = { ink: { left: 50, top: 150, width: 240, height: 180 }, tops, settled: true, width: 1425, height: 540, phone: false };
const run = (hat: ReturnType<typeof createHat>, seconds: number): number => {
  let t = 0;
  while (t < seconds && stepHat(hat, 1 / 60)) t += 1 / 60;
  return t;
};

describe("cowboy-hat params", () => {
  it("defaults, clamps, never throws", () => {
    expect(parseHatParams(undefined)).toEqual(HAT_DEFAULTS);
    expect(parseHatParams({ size: 0.1, start: 7, wind: "x" })).toMatchObject({ size: 0.6, start: 2, wind: 1 });
  });
});

describe("cowboy-hat layout", () => {
  it("is plainly visible at 1x on desktop and phone", () => {
    expect(hatSize(540, false, 1)).toBeGreaterThanOrEqual(540 * 0.2);
    expect(hatSize(444, true, 1)).toBeGreaterThanOrEqual(68);
  });
  it("finds the highest letter top in a span", () => {
    expect(highestIn(tops, 70, 130)).toEqual({ i: 100, y: 10 });
    expect(highestIn(tops, 60, 79)).toBeNull();
  });
  it("hangs on the two end corners (tipped outward) and sits clear on top of the middle", () => {
    const { perches, S } = hatScene(ledge, HAT_DEFAULTS);
    const scale = 240 / 200;
    expect(perches).toHaveLength(3);
    expect(perches[0].hang).toBeLessThan(0);
    expect(perches[2].hang).toBeGreaterThan(0);
    // The left corner: the T's first column (plus the inset); the right one: the Y's last.
    expect(perches[0].x).toBeCloseTo(50 + 4 * scale + 0.05 * S, 0);
    expect(perches[0].y).toBeCloseTo(150 + 20 * scale, 0);
    expect(perches[2].x).toBeCloseTo(50 + 195 * scale - 0.05 * S, 0);
    expect(perches[1].y).toBeCloseTo(150 + 10 * scale - 0.2 * S, 0);
  });
  it("falls back to a flat line without readable pixels", () => {
    const { perches } = hatScene({ ...ledge, tops: null }, HAT_DEFAULTS);
    expect(perches.every((p) => p.y === 150 + 180 * HAT_DEFAULTS.drop)).toBe(true);
  });
});

describe("cowboy-hat motion", () => {
  const { perches, S } = hatScene(ledge, HAT_DEFAULTS);
  it("hangs still until the wind takes it, swings, and comes back to rest", () => {
    const hat = createHat();
    expect(stepHat(hat, 1 / 60)).toBe(false);
    blow(hat, 6, -3);
    expect(stepHat(hat, 1 / 60)).toBe(true);
    let far = 0;
    let high = 0;
    for (let i = 0; i < 40; i++) {
      stepHat(hat, 1 / 60);
      far = Math.max(far, Math.abs(hat.swing));
      high = Math.max(high, hat.hop);
    }
    expect(far).toBeGreaterThan(0.15);
    expect(far).toBeLessThanOrEqual(0.75);
    expect(high).toBeGreaterThan(0.01);
    expect(run(hat, 12)).toBeLessThan(8);
    expect(hatPose(hat, perches, S)).toMatchObject({ x: perches[0].x, y: perches[0].y, angle: perches[0].hang });
  });
  it("a click asks for the nearest other corner", () => {
    const hat = createHat(0);
    expect(targetPerch(hat, perches, perches[0].x)).toBe(1);
    expect(targetPerch(hat, perches, 1000)).toBe(2);
  });
  it("the toss is an arc with one full turn that ends on the new corner", () => {
    const hat = createHat(0);
    expect(toss(hat, 0, perches, 0.5)).toBe(false);
    expect(toss(hat, 2, perches, 0.5)).toBe(true);
    expect(toss(hat, 1, perches, 0.5)).toBe(false);
    const start = hatPose(hat, perches, S);
    expect(start.x).toBeCloseTo(perches[0].x);
    let top = Infinity;
    let last = start.angle;
    let turned = 0;
    while (hat.flight) {
      stepHat(hat, 1 / 60);
      const p = hatPose(hat, perches, S);
      top = Math.min(top, p.y);
      if (hat.flight) {
        expect(p.angle).toBeGreaterThanOrEqual(last - 1e-9);
        turned += p.angle - last;
        last = p.angle;
      }
    }
    expect(top).toBeLessThan(Math.min(perches[0].y, perches[2].y) - 0.4 * S);
    expect(turned).toBeGreaterThan(Math.PI * 1.9);
    expect(run(hat, 12)).toBeLessThan(8);
    expect(hatPose(hat, perches, S)).toMatchObject({ x: perches[2].x, y: perches[2].y, angle: perches[2].hang, face: 1 });
  });
});
