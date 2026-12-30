import { describe, expect, it } from "vitest";
import { skyRamp } from "./colours";
import { BEAST, BEASTS, BIRD, BIRDS, flying, newFlock, writeBirds, writeHerd } from "./flock";
import { placeSunrise } from "./layout";
import { PRIDE_SUNRISE_DEFAULTS, parsePrideSunriseParams } from "./params";
import { fillRows, riverAt } from "./plates";
import { newShow, nextTurn } from "./show";
import { hoof } from "./sprites";
import { atRest, click, cling, FREE, heave, letGo, NECK, newSun, press, pull, REST, step, type Sun, TOP } from "./sun";

/** Runs the sun for some seconds; returns how often it tore off. */
const run = (s: Sun, seconds: number, dt = 1 / 60): number => {
  let tore = 0;
  for (let t = 0; t < seconds; t += dt) if (step(s, dt)) tore++;
  return tore;
};
const scene = (over: Partial<Parameters<typeof placeSunrise>[0]> = {}) =>
  placeSunrise({
    width: 1440,
    height: 540,
    pic: { left: 480, top: 0, width: 960, height: 540 },
    top: TOP,
    phone: false,
    size: 0.104,
    ink: { left: 48, top: 200, width: 500, height: 100 },
    text: { left: 48, top: 334, width: 560, height: 44 },
    ...over,
  });

describe("the sun", () => {
  it("rises all the way on a click, tears off once, and comes back to rest after its day", () => {
    const s = newSun();
    click(s);
    expect(run(s, 3)).toBe(1);
    expect(s.free).toBe(true);
    expect(Math.abs(s.c - TOP)).toBeLessThan(0.15);
    expect(s.level).toBeGreaterThan(0.9);
    run(s, 20);
    expect(atRest(s)).toBe(true);
  });

  it("answers a click within a tenth of a second", () => {
    const s = newSun();
    click(s);
    run(s, 0.1);
    expect(s.c - REST).toBeGreaterThan(0.04);
  });

  it("sinks back when it is let go before it is free", () => {
    const s = newSun();
    press(s);
    pull(s, 0.7, 0);
    expect(run(s, 1)).toBe(0);
    expect(s.c).toBeGreaterThan(0.4);
    letGo(s);
    expect(run(s, 6)).toBe(0);
    expect(atRest(s)).toBe(true);
  });

  it("clings near the horizon and is free when it is pulled hard enough", () => {
    expect(cling(0.5, false)).toBe(0.5);
    expect(cling(NECK + 0.5, false)).toBeLessThan(NECK + 0.5);
    expect(cling(NECK + 0.5, true)).toBe(NECK + 0.5);
    const s = newSun();
    press(s);
    pull(s, 1.75, 0);
    expect(run(s, 1.5)).toBe(1);
    letGo(s);
    expect(s.mode).toBe("day");
  });

  it("goes down on a click while it is up, and rises again on the next", () => {
    const s = newSun();
    click(s);
    run(s, 4);
    click(s);
    run(s, 0.1);
    expect(s.mode).toBe("set");
    run(s, 2.5);
    expect(s.c).toBeLessThan(FREE);
    click(s);
    expect(run(s, 3)).toBe(1);
    expect(s.goes).toBe(2);
  });

  it("only tries when it heaves by itself", () => {
    const s = newSun();
    heave(s, 0.6);
    expect(run(s, 8)).toBe(0);
    expect(atRest(s)).toBe(true);
  });

  it("stays finite when frames are far apart", () => {
    const s = newSun();
    click(s);
    run(s, 20, 0.14);
    expect(Number.isFinite(s.c)).toBe(true);
    expect(s.c).toBeLessThan(TOP + 0.4);
  });
});

describe("the show", () => {
  it("tries first, then rises, then ends", () => {
    const show = newShow(3);
    const sun = newSun();
    const turns: string[] = [];
    for (let t = 0; t < 120; t += 0.1) {
      const turn = nextTurn(show, sun, 0.1);
      if (turn) turns.push(turn.kind);
      if (t < 2.8) expect(turn).toBeNull();
    }
    expect(turns).toEqual(["heave", "rise", "heave", "heave", "heave"]);
    expect(show.over).toBe(true);
    expect(newShow(0).over).toBe(true);
  });
});

describe("life on the plain", () => {
  it("keeps the birds in their buffer and lets them leave", () => {
    const flock = newFlock(scene(), 7, -1);
    const out = new Float32Array(BIRDS * BIRD);
    for (let t = 0; t < 9; t += 0.25) {
      flock.t = t;
      const n = writeBirds(flock, out);
      expect(n).toBeLessThanOrEqual(BIRDS);
      expect(out.every(Number.isFinite)).toBe(true);
    }
    expect(flying(flock)).toBe(false);
  });

  it("walks the herd to the right, from behind the father", () => {
    const s = scene();
    const a = new Float32Array(BEASTS * BEAST);
    const b = new Float32Array(BEASTS * BEAST);
    expect(writeHerd(s, 1, false, 0, a)).toBe(0);
    expect(writeHerd(s, 0, true, 1, a)).toBe(4);
    writeHerd(s, 4, true, 1, b);
    expect(a[0]).toBeLessThan(s.sunX);
    expect(b[0]).toBeGreaterThan(a[0]);
  });

  it("keeps a hoof on the ground for most of the stride", () => {
    expect(hoof(0.3, 10, 4).y).toBe(0);
    expect(hoof(0.8, 10, 4).y).toBeGreaterThan(0);
    expect(hoof(0, 10, 4).x).toBeCloseTo(10);
    expect(hoof(0.9999, 10, 4).x).toBeCloseTo(10, 1);
  });
});

describe("the place", () => {
  it("keeps the whole sun under the navbar at its top", () => {
    const s = scene();
    expect(s.horizon - (1 + TOP) * s.radius).toBeGreaterThanOrEqual(55.9);
    expect(s.pic.left).toBe(480);
  });

  it("moves the picture out of the title where the page is narrow, never the sun out of the page", () => {
    const s = scene({ width: 1024, pic: { left: 64, top: 0, width: 960, height: 540 } });
    expect(s.pic.left).toBeGreaterThan(64);
    expect(s.sunX + s.radius).toBeLessThanOrEqual(1024 - 23.9);
    expect(scene({ phone: true }).pic.left).toBe(480);
  });
});

describe("the picture", () => {
  it("has a blue night and a gold day", () => {
    const night = skyRamp(-1);
    const day = skyRamp(1);
    expect(night[2]).toBeGreaterThan(night[0]);
    expect(day[0]).toBeGreaterThan(day[2]);
    expect(Array.from(skyRamp(7))).toEqual(Array.from(day));
  });

  it("finds the river by its yellow", () => {
    expect(riverAt(230, 190, 70)).toBeGreaterThan(200);
    expect(riverAt(110, 60, 20)).toBe(0);
  });

  it("fills what the lions covered from both sides", () => {
    const [w, h] = [8, 2];
    const px = new Uint8ClampedArray(w * h * 4).fill(100);
    const cover = new Uint8ClampedArray(w * h * 4);
    for (const x of [3, 4]) {
      px.set([0, 255, 0, 255], (w + x) * 4);
      cover[(w + x) * 4 + 3] = 255;
    }
    fillRows(px, cover, w, h, 0);
    expect(Math.abs(px[(w + 3) * 4 + 1] - 100)).toBeLessThan(12);
  });
});

it("reads its params", () => {
  expect(parsePrideSunriseParams({})).toEqual(PRIDE_SUNRISE_DEFAULTS);
  expect(parsePrideSunriseParams({ size: 9 }).size).toBe(0.16);
});
