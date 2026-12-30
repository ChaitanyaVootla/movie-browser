import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { createBoat, shoulder, type Boat } from "./boat";
import { bankY, ground, placeBrook, project, type Brook } from "./brook";
import { createCurrent, eddyNow, flowAt, MOST_EDDIES, stepCurrent, stir, type Leg } from "./current";
import { PAPER_BOAT_DEFAULTS, parsePaperBoatParams } from "./params";
import { boatAt, callFleet, createPlay, drag, inSight, letGo, lift, newPage, splash, stepPlay, touchWater, wade, waterAt, type Play } from "./play";
import { poseOf } from "./pose";
import { findLegs } from "./textures";
import { CALM, createPool, heightAt, press, stepPool } from "./waves";

type Ledge = Parameters<typeof placeBrook>[0];
const ledge = (o: Pick<Ledge, "ink" | "width" | "height" | "phone">): Ledge => ({ tops: null, settled: true, ...o }) as Ledge;
const DESK = {
  ledge: ledge({ ink: { left: 48, top: 148, width: 200, height: 176 }, width: 1440, height: 540, phone: false }),
  text: [{ left: 48, top: 356, width: 464, height: 23 }, { left: 48, top: 422, width: 314, height: 32 }],
  legs: [{ x: 60, r: 10 }, { x: 161, r: 12 }],
};
const PHONE = {
  ledge: ledge({ ink: { left: 146, top: 187, width: 98, height: 80 }, width: 390, height: 467, phone: true }),
  text: [{ left: 16, top: 279, width: 358, height: 39 }, { left: 38, top: 353, width: 314, height: 32 }],
  legs: [{ x: 151, r: 5 }, { x: 200, r: 6 }],
};
const SCENES = [["desktop", DESK], ["phone", PHONE]] as const;
const brookOf = (s: { ledge: Ledge; text: readonly { left: number; top: number; width: number; height: number }[] }): Brook => placeBrook(s.ledge, s.text, null, PAPER_BOAT_DEFAULTS);
const run = (p: Play, seconds: number, each?: () => void) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    stepPlay(p, 1 / 60);
    each?.();
  }
};
const empty = (s: (typeof SCENES)[number][1], seed = 3): Play => {
  const p = createPlay(brookOf(s), s.legs, createRng(seed));
  p.boats = [];
  p.nextBoat = 1e9;
  return p;
};
const put = (p: Play, o: Partial<Boat> = {}): Boat => {
  const b = p.water.brook;
  const boat = createBoat({ x: -b.unit * 1.2, d: b.lane.a, unit: b.unit, vx: b.speed * 0.8, ...o });
  p.boats.push(boat);
  return boat;
};

describe.each(SCENES)("the stream, %s", (_name, scene) => {
  const b = brookOf(scene);
  it("ends over the text and runs under the title", () => {
    for (let x = 0; x <= scene.text[0].left + scene.text[0].width - 40; x += 10) expect(bankY(b, x)).toBeLessThan(scene.text[0].top);
    expect(b.foot).toBeLessThan(b.bank.text);
    expect(b.cam.y).toBeLessThan(b.foot);
  });
  it("finds the water under a point it has drawn", () => {
    const at = project(b, 210, 0, -40);
    const back = ground(b, at.x, at.y);
    expect(back.x).toBeCloseTo(210, 4);
    expect(back.d).toBeCloseTo(-40, 4);
  });
  it.each([1, 2, 3, 4, 5, 6])("carries a boat past the letters and out, %i", (seed) => {
    const p = empty(scene, seed);
    const boat = put(p, { d: b.lane.a + (seed % 2 ? 0.4 : -0.3) * b.unit });
    let [time, leap, last] = [0, 0, boat.x];
    while (p.boats.includes(boat) && time < 45) {
      boat.wet = 0;
      stepPlay(p, 1 / 60);
      time += 1 / 60;
      leap = Math.max(leap, Math.abs(boat.x - last));
      last = boat.x;
      const at = project(b, boat.x, 0, boat.d);
      expect(at.y).toBeLessThan(bankY(b, at.x));
      expect([boat.h, boat.pitch, boat.roll, boat.yaw].every(Number.isFinite)).toBe(true);
    }
    expect(time).toBeLessThan(40);
    expect(leap).toBeLessThan(b.unit * 0.06);
  });
  it("keeps a whole fleet off the text", () => {
    const p = empty(scene);
    callFleet(p);
    const papers = new Set<number>();
    let [most, over] = [0, -1e9];
    run(p, 30, () => {
      most = Math.max(most, p.boats.filter((o) => inSight(p, o)).length);
      for (const o of p.boats) {
        papers.add(o.paper);
        const at = project(b, o.x, 0, o.d);
        over = Math.max(over, at.y - bankY(b, at.x));
      }
    });
    expect(most).toBeGreaterThanOrEqual(4);
    expect(over).toBeLessThan(0);
    expect(papers.size).toBeGreaterThan(4);
  });
});

describe("the surface", () => {
  it("keeps its water: a press makes rings, no hole that stays", () => {
    const p = createPool({ x0: 0, x1: 900, d0: -300, d1: 200 });
    press(p, 450, 0, 26, -560);
    let far = 0;
    for (let i = 0; i < 40; i++) {
      stepPool(p, 1 / 30, 120, 0);
      far = Math.max(far, Math.abs(heightAt(p, 520, 0)));
    }
    expect(far).toBeGreaterThan(0.5);
    for (let i = 0; i < 900 && p.stir > CALM; i++) stepPool(p, 1 / 30, 120, 0);
    expect(p.stir).toBeLessThanOrEqual(CALM);
    expect(Math.abs(heightAt(p, 450, 0))).toBeLessThan(0.1);
  });
});

describe("the current", () => {
  const b = brookOf(DESK);
  const legs: Leg[] = [...DESK.legs];
  it("runs to the right, round a letter and slower behind it", () => {
    const c = createCurrent(b, legs);
    const flow = { x: 0, d: 0 } as Parameters<typeof flowAt>[4];
    const free = flowAt(c, b, 400, b.lane.a, flow).x;
    expect(free).toBeGreaterThan(b.speed * 0.4);
    expect(flowAt(c, b, legs[1].x + legs[1].r * 1.6, 0, flow).x).toBeLessThan(free);
  });
  it("sheds a few eddies that come and go", () => {
    const c = createCurrent(b, legs);
    const rng = createRng(2);
    for (let i = 0; i < 1800; i++) {
      stepCurrent(c, b, 1 / 60, rng);
      expect(c.eddies.length).toBeLessThanOrEqual(MOST_EDDIES + 1);
    }
    expect(c.eddies.some((e) => Math.abs(eddyNow(e)) > 0)).toBe(true);
  });
  it("is pushed by a hand and forgets it", () => {
    const c = createCurrent(b, legs);
    const flow = { x: 0, d: 0 } as Parameters<typeof flowAt>[4];
    const before = flowAt(c, b, 700, 40, flow).x;
    stir(c, { x: 700, d: 40, vx: 300, vd: 0, out: 0, r: 100 });
    expect(flowAt(c, b, 700, 40, flow).x).toBeGreaterThan(before + 40);
    for (let i = 0; i < 600; i++) stepCurrent(c, b, 1 / 60, createRng(1));
    expect(Math.abs(flowAt(c, b, 700, 40, flow).x - before)).toBeLessThan(b.speed * 0.5);
  });
});

describe("playing", () => {
  it("answers three goes in three ways", () => {
    const p = empty(DESK);
    put(p, { x: 500, d: 20 });
    expect(touchWater(p, 700, 400)).toBe(true);
    expect(p.boats.length).toBe(1);
    expect(p.bubbles.length).toBeGreaterThan(0);
    expect(p.water.pool.stir).toBeGreaterThan(CALM);
    touchWater(p, 700, 400);
    expect(p.boats.at(-1)?.mode).toBe("falling-page");
    touchWater(p, 700, 400);
    expect(p.coming.length).toBeGreaterThan(4);
  });
  it("sends a new page when no boat is there, and the page becomes a boat", () => {
    const p = empty(DESK);
    touchWater(p, 700, 400);
    const page = p.boats[0];
    expect(page.mode).toBe("falling-page");
    run(p, 5);
    expect(page.mode).toBe("afloat");
    expect(page.h).toBeLessThan(p.water.brook.unit * 0.2);
  });
  it("does not take a click on the bank or in the sky", () => {
    const p = empty(DESK);
    expect(waterAt(p, 200, 440)).toBeNull();
    expect(waterAt(p, 700, 60)).toBeNull();
    expect(touchWater(p, 200, 440)).toBe(false);
  });
  it("lands once when it is let go, and never goes under", () => {
    const p = empty(DESK);
    const boat = put(p, { x: 500, d: 20 });
    run(p, 1);
    const at = project(p.water.brook, boat.x, boat.unit * 0.3, boat.d);
    expect(boatAt(p, at.x, at.y, 6)).toBe(boat);
    lift(p, boat, at.x, at.y);
    for (let i = 0; i < 40; i++) {
      drag(p, at.x + i * 3, at.y - 30);
      stepPlay(p, 1 / 60);
    }
    expect(boat.h).toBeGreaterThan(boat.unit * 0.15);
    letGo(p);
    let [hits, low] = [0, 1e9];
    run(p, 3, () => {
      hits += boat.hit > 0 ? 1 : 0;
      low = Math.min(low, boat.h);
    });
    expect(hits).toBe(1);
    expect(low).toBeGreaterThan(-boat.unit * 0.3);
    expect(Math.abs(boat.pitch)).toBeLessThan(0.5);
  });
  it("is rocked by a splash and pushed by a hand", () => {
    const calm = empty(DESK);
    const wild = empty(DESK);
    const [a, b] = [put(calm, { x: 600, d: 30 }), put(wild, { x: 600, d: 30 })];
    splash(wild, 680, 30, 1);
    let [quiet, rocked] = [0, 0];
    run(calm, 1.5, () => (quiet = Math.max(quiet, Math.abs(a.pitch))));
    run(wild, 1.5, () => (rocked = Math.max(rocked, Math.abs(b.pitch))));
    expect(rocked).toBeGreaterThan(quiet);
    const pushed = empty(DESK);
    const c = put(pushed, { x: 600, d: 30 });
    const at = project(pushed.water.brook, 560, 0, 30);
    run(pushed, 1.5, () => wade(pushed, at.x, at.y, 500, 0, 1 / 60));
    expect(c.x).toBeGreaterThan(a.x);
  });
  it("ends as a sheet when it is soaked", () => {
    const p = empty(DESK);
    const boat = put(p, { x: 460, d: 0, wet: 0.99 });
    boat.t = 5;
    run(p, 2);
    expect(boat.mode).toBe("opening");
    expect(poseOf(boat).folds.half).toBe(1);
    let time = 0;
    while (boat.mode === "opening" && time < 12) {
      stepPlay(p, 1 / 60);
      time += 1 / 60;
    }
    expect(boat.mode).toBe("page");
    expect(poseOf(boat).folds.half).toBe(0);
  });
  it("sends boats by itself, at uneven times", () => {
    const p = createPlay(brookOf(DESK), DESK.legs, createRng(8));
    const starts: number[] = [];
    const seen = new Set<Boat>(p.boats);
    let time = 0;
    run(p, 150, () => {
      time += 1 / 60;
      for (const b of p.boats) if (!seen.has(b)) { seen.add(b); starts.push(time); }
    });
    expect(starts.length).toBeGreaterThanOrEqual(3);
    const gaps = starts.slice(1).map((t, i) => t - starts[i]);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(1);
  });
  it("puts a page down clear of the boat that is there", () => {
    const p = empty(PHONE);
    const b = p.water.brook;
    const there = put(p, { x: b.drop.from - b.speed * 3.2, d: b.lane.a });
    expect(Math.abs(newPage(p, 60).d - there.d)).toBeGreaterThan(b.unit * 0.5);
  });
  it("moves two hulls apart", () => {
    const [a, b] = [createBoat({ x: 0, d: 0, unit: 100 }), createBoat({ x: 40, d: 10, unit: 100 })];
    const before = Math.hypot(b.x - a.x, b.d - a.d);
    for (let i = 0; i < 30; i++) shoulder(a, b);
    expect(Math.hypot(b.x - a.x, b.d - a.d)).toBeGreaterThan(before);
  });
});

describe("what it reads", () => {
  it("finds where the letters stand", () => {
    const [w, h] = [60, 40];
    const alpha = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (const x of [10, 11, 12, 40, 41, 42]) alpha[y * w + x] = 255;
    const legs = findLegs(alpha, w, h, { left: 100, top: 0, width: 120, height: 80 });
    expect(legs.length).toBe(2);
    expect(legs[0].x).toBeGreaterThan(118);
    expect(legs[0].x).toBeLessThan(128);
    expect(findLegs(null, w, h, { left: 0, top: 0, width: 100, height: 80 })).toEqual([]);
  });
  it("keeps its numbers in range", () => {
    expect(parsePaperBoatParams({})).toEqual(PAPER_BOAT_DEFAULTS);
    expect(parsePaperBoatParams({ size: 9, current: -3 })).toEqual({ size: 1.4, current: 0.4 });
  });
});
