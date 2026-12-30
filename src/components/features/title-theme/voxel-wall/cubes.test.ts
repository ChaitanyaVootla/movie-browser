import { describe, expect, it } from "vitest";
import { Cubes, newPose } from "./cubes";
import { planFor, posesFor } from "./layout";
import { egg, LOW_TITLE, TALL_TITLE } from "./letters";

const COLS = 40;
const ROWS = 20;
const make = () => {
  const pose = newPose(COLS * ROWS);
  pose.high.forEach((_, i) => (pose.high[i] = i % 3));
  pose.show[5] = -1;
  return new Cubes(COLS, ROWS, 8, 0, 0, pose, new Float32Array(COLS * ROWS).fill(1), () => 0.5);
};
const run = (c: Cubes, seconds: number) => {
  let on = true;
  for (let t = 0; t < seconds; t += 1 / 60) on = c.step(1 / 60);
  return on;
};

describe("the wall", () => {
  it("rests until it is pushed, goes in at once, and comes back exactly", () => {
    const c = make();
    const home = Array.from(c.z);
    expect(c.step(1 / 60)).toBe(false);
    c.push(20, 80, 280, 80, 20, 24, 1);
    run(c, 0.1);
    expect(c.z[10 * COLS + 20]).toBeLessThan(-12);
    expect(run(c, 6)).toBe(false);
    expect(Array.from(c.z)).toEqual(home);
    expect(c.light.every((v) => v === 0) && c.dye.every((v) => v === 0)).toBe(true);
  });

  it("shows something else where a ring has passed", () => {
    const c = make();
    const other = newPose(COLS * ROWS);
    other.high.fill(30);
    other.dye.fill(4.95);
    c.ring({ x: 0, y: 0, speed: 800, kick: 50, light: 1, kind: 2, reach: 600, pose: other });
    run(c, 0.1);
    expect(c.dye[0]).toBeCloseTo(4.95);
    expect(c.dye[COLS * ROWS - 1]).toBe(0);
    expect(run(c, 6)).toBe(false);
    expect(c.z.every((v) => v === 30)).toBe(true);
    expect(c.top).toBe(30);
  });

  it("raises steps and takes them away again", () => {
    const c = make();
    c.climb({ x: 160, y: 80, steps: 4, wide: 16, high: 6, at: 0.05, stay: 0.6, kind: 2 });
    run(c, 0.5);
    expect(c.z[10 * COLS + 20]).toBeGreaterThan(16);
    expect(run(c, 6)).toBe(false);
    expect(c.top).toBeLessThan(3);
  });
});

describe("the plan", () => {
  const scene = (width: number, height: number, left: number, wide: number, ink: number, text: number) => ({
    width, height, phone: width < 768,
    ink: { left: 48, top: ink, width: 300, height: 120 }, texts: [{ left: 60, top: text, width: 500, height: 40 }],
    still: { left, top: 0, width: wide, height: (wide * 9) / 16 },
  });
  it.each([
    ["phone", scene(390, 480, 0, 390, 190, 285)],
    ["tablet", scene(820, 660, 246, 574, 275, 462)],
    ["laptop", scene(1024, 460, 492, 532, 122, 265)],
    ["desktop", scene(1440, 540, 480, 960, 121, 335)],
    ["wide", scene(1920, 660, 747, 1173, 200, 440)],
  ])("the title stands above the texts and inside the hero: %s", (_, s) => {
    const p = planFor(s);
    const [x, y] = [p.left + p.at[0] * p.size, p.up + p.at[1] * p.size];
    expect(x).toBeGreaterThan(0);
    expect(x + p.words.cols * p.size).toBeLessThan(s.width);
    expect(y).toBeGreaterThan(20);
    expect(y + p.words.rows * p.size).toBeLessThan(s.texts[0].top);
    const { title, egg: hidden } = posesFor(s, p);
    expect(title.show.filter((v) => v === 1)).toHaveLength(p.words.bits.reduce((m, v) => m + v, 0));
    expect([...title.high, ...hidden.high].every(Number.isFinite)).toBe(true);
  });

  it("spells it in both ways with the same cubes, and the egg has all its colours", () => {
    const count = (b: Uint8Array) => b.reduce((m, v) => m + v, 0);
    expect(count(TALL_TITLE.bits)).toBe(count(LOW_TITLE.bits));
    const kinds = new Set<number>();
    for (let y = -20; y < 20; y++) for (let x = -20; x < 20; x++) kinds.add(egg(x + 0.5, y + 0.5, 34)?.kind ?? 0);
    expect([...kinds].sort()).toEqual([0, 1, 2, 3, 4]);
  });
});
