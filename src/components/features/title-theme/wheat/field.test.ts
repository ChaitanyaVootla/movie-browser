import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { flapAt, flush, stepFlock, writeFlock } from "./birds";
import { wheatScene, type Hero } from "./layout";
import { earAt, MAN, ridge, SIZE } from "./outline";
import { parseWheatParams, WHEAT_DEFAULTS } from "./params";
import { actOf, SUN_S, sunBand } from "./play";
import { shed, stepSpecks, writeSpecks, type Speck } from "./specks";
import { DOT, MAX_BIRDS, MAX_SPECKS } from "./stages";
import { plant, STALK, thickness } from "./stand";
import { patches } from "./strip";
import { createSheet } from "./wind";

const ground = { x0: -640, x1: 1280, yBot: 720, drop: 60 };

describe("the field past the picture", () => {
  it("goes on where the picture's ridge ends, without a step", () => {
    expect(Math.abs(ridge(1, 60) - ridge(-1, 60))).toBeLessThan(0.5);
    expect(ridge(-300, 60)).toBeGreaterThan(ridge(-300));
    expect(ridge(400, 60)).toBe(ridge(400));
    expect(earAt(200)).toBeGreaterThan(earAt(20));
  });

  it("covers every column and never copies from the man", () => {
    const plan = patches(ground.x0, ground.yBot, ground.drop, createRng(4)).filter((p) => p.zoom === 1);
    for (let x = ground.x0; x < 0; x += 10) expect(plan.some((p) => x >= p.x && x <= p.x + p.w)).toBe(true);
    const left = Math.min(...MAN.map(([x]) => x));
    for (const p of plan) expect(p.sx + p.w).toBeLessThan(left);
  });

  it("goes on below the picture on a phone", () => {
    const plan = patches(-12, 900, 0, createRng(4));
    expect(Math.max(...plan.map((p) => p.y + p.h))).toBeGreaterThan(900);
  });
});

describe("the stalks", () => {
  const all = plant(ground, 1, createRng(98));
  const rows = Array.from({ length: all.length / STALK }, (_, i) => all.subarray(i * STALK, (i + 1) * STALK));

  it("start inside the photograph, at every depth, and get fewer into it", () => {
    const inside = rows.filter((r) => r[0] > 60);
    expect(inside.length).toBeGreaterThan(100);
    expect(inside.length).toBeLessThan(rows.length * 0.6);
    expect(thickness(-300, 100, 720)).toBeGreaterThan(thickness(300, 100, 720));
    const lengths = rows.map((r) => r[2]);
    expect(Math.max(...lengths)).toBeGreaterThan(Math.min(...lengths) * 5);
  });

  it("are the same for the same seed and far ones come first", () => {
    expect(plant(ground, 1, createRng(98))).toEqual(all);
    const mean = (part: Float32Array[]) => part.reduce((s, r) => s + r[2], 0) / part.length;
    expect(mean(rows.slice(0, 200))).toBeLessThan(mean(rows.slice(-200)));
  });

  it("leave the man alone", () => {
    for (const r of rows) {
      const tip = r[1] - r[2] * 0.94;
      if (r[0] > 780 && r[0] < 1090) expect(tip).toBeGreaterThan(560);
    }
  });
});

describe("the page", () => {
  const rows = [{ left: 48, top: 356, width: 427, height: 23 }, { left: 48, top: 390, width: 220, height: 20 }, { left: 48, top: 422, width: 314, height: 32 }];
  const hero: Hero = { width: 1440, height: 540, phone: false, logo: { left: 48, top: 269, width: 600, height: 55 }, rows, tagline: rows[0] };
  const view = { x: 480, y: 0, scale: 0.75, crop: [0, 0, 1, 1] as [number, number, number, number] };

  it("keeps the far end of the field under the tagline", () => {
    const s = wheatScene(view, hero);
    const x = (48 + 427 * 0.62 - 480) / 0.75;
    expect(ridge(x, s.drop) * 0.75).toBeGreaterThan(356 + 20);
    expect(s.x0).toBeLessThanOrEqual(-640);
    expect(s.boxes).toHaveLength(3);
  });

  it("ends before the ratings on a phone", () => {
    const phone = wheatScene({ ...view, x: 0, scale: 390 / 1280 }, {
      width: 390, height: 416, phone: true, logo: { left: 38, top: 187, width: 312, height: 29 },
      rows: [{ left: 16, top: 228, width: 340, height: 39 }, { left: 90, top: 274, width: 210, height: 20 }, { left: 38, top: 302, width: 314, height: 32 }], tagline: null,
    });
    expect(phone.light[3]).toBeLessThan(274);
    expect(phone.yBot).toBeGreaterThan(SIZE.height);
  });

  it("clamps its params", () => {
    expect(parseWheatParams(undefined)).toEqual(WHEAT_DEFAULTS);
    expect(parseWheatParams({ strength: 99, every: "x" })).toEqual({ ...WHEAT_DEFAULTS, strength: 1.6 });
  });
});

describe("play", () => {
  it("does something else on the second and the third go", () => {
    expect(actOf(1)).toMatchObject({ birds: 0, sun: 0, answer: 0 });
    expect(actOf(2).answer).toBeGreaterThan(0);
    expect(actOf(3).birds).toBeGreaterThan(20);
    expect(actOf(3).sun).toBe(1);
    expect(actOf(4).birds).toBe(0);
  });

  it("opens and closes the cloud from right to left", () => {
    expect(sunBand(null)).toEqual([0, 0, 0]);
    const at = (age: number) => sunBand({ age, strength: 1 });
    expect(at(0)[2]).toBe(0);
    expect(at(2.5)[0]).toBeLessThan(at(1)[0]);
    expect(at(4)[2]).toBe(1);
    expect(at(SUN_S)[2]).toBe(0);
  });

  it("lets the flock leave the field upwards and be gone", () => {
    const rng = createRng(7);
    const f = flush(300, 600, 45, 99, [[340, 350], [400, 235], [440, 150], [500, 92], [455, 50]], rng);
    expect(f.birds).toHaveLength(MAX_BIRDS);
    const out = new Float32Array(MAX_BIRDS * DOT);
    let left = 0;
    let most = 0;
    let t = 0;
    while (stepFlock(f, 1 / 60, rng, () => left++) && t < 9) {
      t += 1 / 60;
      most = Math.max(most, writeFlock(f, 0.75, out));
    }
    expect(left).toBe(MAX_BIRDS);
    expect(most).toBeGreaterThan(MAX_BIRDS / 2);
    expect(t).toBeLessThan(6);
    expect(f.birds.reduce((s, b) => s + b.y, 0) / MAX_BIRDS).toBeLessThan(330);
    expect(out.every(Number.isFinite)).toBe(true);
    expect(flapAt(Math.PI / 2)).toBeGreaterThan(0.9);
  });

  it("sheds chaff that sinks and is gone, never more than fits", () => {
    const rng = createRng(3);
    const list: Speck[] = [];
    const sheet = createSheet(-600, 1280, 720, 40);
    shed(list, rng, 200, 600, 40, 0, -90, 900);
    expect(list).toHaveLength(MAX_SPECKS);
    expect(writeSpecks(list, new Float32Array(MAX_SPECKS * DOT))).toBe(MAX_SPECKS);
    for (let t = 0; t < 3.2; t += 1 / 60) stepSpecks(list, 1 / 60, sheet);
    expect(list).toHaveLength(0);
  });
});
