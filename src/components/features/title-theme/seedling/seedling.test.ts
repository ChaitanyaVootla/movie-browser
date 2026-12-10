import { describe, expect, it } from "vitest";
import { bootHeight, groundFromTops, seedlingScene } from "./layout";
import { BOOT_ASPECT } from "./paint";
import { parseSeedlingParams, SEEDLING_DEFAULTS } from "./params";
import { addLeaf, createPlant, gust, leafPoses, MAX_LEAVES, restLight, scrollPush, setLight, START_LEAVES, stemLength, stemPoints, stepPlant } from "./plant";

const settle = (p: ReturnType<typeof createPlant>, seconds = 12) => {
  let moving = true;
  for (let i = 0; i < seconds * 60; i++) moving = stepPlant(p, 1 / 60);
  return moving;
};

describe("seedling params", () => {
  it("defaults, clamps and never throws", () => {
    expect(parseSeedlingParams(undefined)).toEqual(SEEDLING_DEFAULTS);
    expect(parseSeedlingParams({ leaves: 40, size: "big", breeze: -1 }).leaves).toBe(9);
    expect(parseSeedlingParams({ breeze: -1 }).breeze).toBe(0);
  });
});

describe("the seedling", () => {
  it("starts with three leaves, nearly upright, and comes to rest", () => {
    const p = createPlant();
    expect(p.leaves.length).toBe(START_LEAVES);
    expect(settle(p)).toBe(false);
    expect(Math.abs(p.lean)).toBeLessThan(0.1);
  });

  it("leans toward the light, slowly, and back when it leaves", () => {
    const p = createPlant();
    setLight(p, 6, -1);
    for (let i = 0; i < 12; i++) stepPlant(p, 1 / 60); // 0.2 s: barely started
    expect(p.lean).toBeLessThan(0.15);
    settle(p);
    expect(p.lean).toBeGreaterThan(0.4);
    const tip = stemPoints(p).at(-1);
    expect(tip && tip.x).toBeGreaterThan(0.2);
    setLight(p, -6, -1);
    settle(p);
    expect(p.lean).toBeLessThan(-0.4);
    restLight(p);
    settle(p);
    expect(Math.abs(p.lean)).toBeLessThan(0.1);
  });

  it("never snaps: the lean changes a little each frame even on a sudden light", () => {
    const p = createPlant();
    setLight(p, 8, 0);
    let prev = p.lean;
    for (let i = 0; i < 600; i++) {
      stepPlant(p, 1 / 60);
      expect(Math.abs(p.lean - prev)).toBeLessThan(0.02);
      prev = p.lean;
    }
  });

  it("puts out one more leaf per click: it unrolls, the stem grows, up to nine", () => {
    const p = createPlant();
    expect(addLeaf(p)).toBe(true);
    expect(p.leaves.length).toBe(4);
    const fresh = p.leaves[3];
    expect(fresh.grown).toBe(0);
    expect(fresh.side).toBe(0);
    expect(p.leaves[2].side).not.toBe(0);
    for (let i = 0; i < 30; i++) stepPlant(p, 1 / 60);
    expect(fresh.grown).toBeGreaterThan(0.2);
    expect(fresh.grown).toBeLessThan(0.6);
    settle(p);
    expect(fresh.grown).toBe(1);
    expect(p.length).toBeCloseTo(stemLength(4, 1.6), 3);
    while (p.leaves.length < MAX_LEAVES) expect(addLeaf(p, 1)).toBe(true);
    expect(addLeaf(p)).toBe(false);
    expect(p.leaves.length).toBe(MAX_LEAVES);
    // At the maximum a click only makes it shiver.
    expect(stepPlant(p, 1 / 60)).toBe(true);
  });

  it("respects the room above it", () => {
    expect(stemLength(9, 1.2)).toBe(1.2);
    expect(stemLength(3, 1.6)).toBe(1);
    const p = createPlant(9);
    expect(p.leaves.length).toBe(9);
    expect(p.length).toBeLessThanOrEqual(1.6);
  });

  it("leaves stay on the stem, in order, and turn with the light", () => {
    const p = createPlant(6);
    setLight(p, 5, -2);
    settle(p);
    const stem = stemPoints(p);
    const right = leafPoses(p, stem);
    expect(right.length).toBe(6);
    for (const l of right) {
      expect(Number.isFinite(l.x + l.y + l.angle + l.length)).toBe(true);
      expect(l.face).toBeGreaterThan(0.3);
      expect(l.face).toBeLessThanOrEqual(1);
    }
    for (let i = 1; i < right.length; i++) expect(right[i].y).toBeLessThanOrEqual(right[i - 1].y + 1e-6);
    setLight(p, -5, -2);
    settle(p);
    const left = leafPoses(p, stemPoints(p));
    // Every leaf has swung toward the light's new side.
    left.forEach((l, i) => expect(l.angle).toBeLessThan(right[i].angle));
  });

  it("wind and scrolling move it and it comes back to rest", () => {
    const p = createPlant();
    settle(p);
    gust(p, 1.2, 900);
    expect(stepPlant(p, 1 / 60)).toBe(true);
    expect(settle(p)).toBe(false);
    scrollPush(p, 400);
    expect(Math.abs(p.leanVel)).toBeLessThan(1.12);
    expect(stepPlant(p, 1 / 60)).toBe(true);
    expect(settle(p)).toBe(false);
  });
});

describe("seedling layout", () => {
  it("the boot is about 16% of a desktop hero and 48-60px on a phone", () => {
    expect(bootHeight(540, false, 1)).toBe(84);
    expect(bootHeight(420, true, 1)).toBe(53);
    expect(bootHeight(2000, false, 1)).toBe(92);
  });

  it("stands on the tall parts of the letters under it", () => {
    const tops = new Float32Array(300).fill(Infinity);
    for (let x = 100; x < 130; x++) tops[x] = 20; // an L's stem
    for (let x = 130; x < 190; x++) tops[x] = 80; // its foot
    const ink = { left: 40, top: 200, width: 300, height: 100 };
    expect(groundFromTops(tops, ink, 130, 240)).toBe(220);
    expect(groundFromTops(tops, ink, 0, 60)).toBeNull();
    expect(groundFromTops(null, ink, 100, 200)).toBeNull();
  });

  it("puts the sole on the ground, the seedling in the mouth of the boot, under the navbar", () => {
    const ink = { left: 48, top: 232, width: 500, height: 100 };
    const s = seedlingScene(1425, 540, false, SEEDLING_DEFAULTS, ink, 255);
    expect(s.bootTop + s.H).toBeCloseTo(256, 5);
    expect(s.bootLeft + (s.H * BOOT_ASPECT) / 2).toBeCloseTo(48 + 500 * 0.33, 5);
    expect(s.footY).toBeGreaterThan(s.bootTop);
    expect(s.footY).toBeLessThan(s.bootTop + s.H * 0.2);
    expect(s.footY - s.U * (s.maxLength + 0.5)).toBeGreaterThanOrEqual(64);
    // No pixels: a fixed drop under the top of the logo's box.
    expect(seedlingScene(1425, 540, false, SEEDLING_DEFAULTS, ink, null).bootTop + 84).toBeCloseTo(232 + 17 + 1, 5);
    const phone = seedlingScene(390, 420, true, SEEDLING_DEFAULTS, { left: 65, top: 200, width: 260, height: 52 }, 208);
    expect(phone.H).toBeGreaterThanOrEqual(48);
    expect(phone.bootLeft + phone.H * BOOT_ASPECT).toBeLessThan(205);
  });
});
