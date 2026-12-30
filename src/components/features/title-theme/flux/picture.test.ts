import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { beat, createLight, FLASH_GAP_S, HOLD_S, LANE_COUNT, LAST_ARC, powerOf, release, stepLight, surgeHeads, surgeTime, WONDER_S, wonderAt, type Light } from "./picture-light";
import { buildRibbons, LANES, SIZE, VERTEX } from "./picture-map";
import { add, addEmber, hangAll, MAX_SPARKS, SPARK, stepSparks, throwSparks, writeSparks, type Air, type Spark } from "./picture-sparks";

const DT = 1 / 60;
const ribbons = buildRibbons();
const ends = ribbons.ends.map((e) => e.arc);
const run = (l: Light, s: number, each?: (out: ReturnType<typeof stepLight>, t: number) => void) => {
  for (let t = 0; t < s; t += DT) {
    const out = stepLight(l, DT, ends);
    each?.(out, t);
  }
};
const calm: Air = { hand: null, time: 1, clock: 0, hang: false };

describe("the traced curves", () => {
  it("has one lane per slot of the shader, all on the picture and running to the right", () => {
    expect(LANES).toHaveLength(LANE_COUNT);
    for (const lane of LANES) {
      lane.forEach(([x, y], i) => {
        expect(x > 0 && x < SIZE.width && y > 0 && y < SIZE.height).toBe(true);
        if (i) expect(x).toBeGreaterThan(lane[i - 1][0]);
      });
    }
  });

  it("builds whole vertices, ends within the last arc, and finds points on a lane", () => {
    expect(ribbons.vertices).toHaveLength(ribbons.count * VERTEX);
    expect(Array.from(ribbons.vertices).every(Number.isFinite)).toBe(true);
    for (const e of ribbons.ends) {
      expect(e.arc).toBeLessThan(LAST_ARC + 60);
      expect(Math.hypot(e.dx, e.dy)).toBeCloseTo(1, 5);
    }
    const [x, y] = LANES[4][0];
    expect(ribbons.at(4, -999)).toEqual({ x, y });
    expect(ribbons.at(4, 700).x).toBeGreaterThan(ribbons.at(4, 500).x);
  });
});

describe("the light", () => {
  it("sends a beat into a few lanes and lets each leave its lane once", () => {
    const l = createLight();
    beat(l, 0.75, createRng(3));
    const sent = l.pulses.length;
    expect(sent).toBeGreaterThan(0);
    let left = 0;
    run(l, 4, (out) => (left += out.lanes.length));
    expect(left).toBe(sent);
    expect(l.pulses).toHaveLength(0);
  });

  it("is full after the hold and stronger the longer it was held", () => {
    const l = createLight();
    l.held = true;
    run(l, HOLD_S / 2);
    const half = powerOf(l.charge);
    run(l, HOLD_S / 2 + 0.1);
    expect(l.charge).toBe(1);
    expect(powerOf(l.charge)).toBeGreaterThan(half);
    expect(powerOf(0)).toBeGreaterThan(0.2);
  });

  it("runs a surge one way only, however long it lasts", () => {
    let last = -Infinity;
    for (let age = surgeTime(1) * 0.5; age < 3; age += DT) {
      const { right, left } = surgeHeads({ way: 0, power: 1, age });
      expect(left).toBeNull();
      expect(right ?? 0).toBeGreaterThan(last);
      last = right ?? 0;
    }
  });

  it("never flashes the whole picture more than three times in a second, however fast it is tapped", () => {
    const l = createLight();
    const flashes: number[] = [];
    let since = 0;
    run(l, 6, (_out, t) => {
      since += DT;
      if (since > 0.1) {
        since = 0;
        release(l, 0, 1);
      }
      if (l.sinceFlash === 0) flashes.push(t);
    });
    expect(flashes.length).toBeGreaterThan(2);
    flashes.forEach((t, i) => i && expect(t - flashes[i - 1]).toBeGreaterThanOrEqual(FLASH_GAP_S - DT));
  });

  it("comes back to rest after every kind of surge", () => {
    for (const way of [0, 1, 2] as const) {
      const l = createLight();
      release(l, way, 1);
      run(l, WONDER_S + 4);
      expect(l.surge).toBeNull();
      expect(l.wonder).toBe(-1);
      expect(l.flash + l.kick + l.roll.force).toBe(0);
      expect(l.fire).toBeCloseTo(1, 1);
    }
  });

  it("stops time on the third go and gives everything back at the end", () => {
    expect(wonderAt(1.2).time).toBeCloseTo(0, 5);
    expect(wonderAt(4)).toMatchObject({ open: 1, wet: 1 });
    expect(wonderAt(WONDER_S)).toEqual({ time: 1, open: 0, wet: 0 });
    expect(wonderAt(-1)).toEqual({ time: 1, open: 0, wet: 0 });
  });
});

describe("the sparks", () => {
  const rng = createRng(5);
  it("never holds more than the buffer does, and all of them die", () => {
    const list: Spark[] = [];
    throwSparks(list, rng, { x: 900, y: 400, dx: 1, dy: 0 }, 999, 900, 0);
    addEmber(list, rng);
    expect(list).toHaveLength(MAX_SPARKS);
    const data = new Float32Array(MAX_SPARKS * SPARK);
    expect(writeSparks(list, 1, data)).toBe(MAX_SPARKS);
    expect(data.every(Number.isFinite)).toBe(true);
    for (let t = 0; t < 5; t += DT) stepSparks(list, DT, calm);
    expect(list).toHaveLength(0);
  });

  it("bends towards the hand", () => {
    const fly = (air: Air) => {
      const list: Spark[] = [];
      const s = add(list, { x: 800, y: 300, vx: 0, vy: 0, life: 9 }, rng);
      for (let t = 0; t < 0.15; t += DT) stepSparks(list, DT, air);
      return s?.x ?? 0;
    };
    expect(fly({ ...calm, hand: { x: 960, y: 300, vx: 0, vy: 0, pull: 1 } })).toBeGreaterThan(fly(calm) + 20);
  });

  it("hangs as stars inside the sky, still while time stands, and falls when let go", () => {
    const list: Spark[] = [];
    throwSparks(list, rng, { x: 1300, y: 420, dx: 1, dy: -0.2 }, 40, 900, 0);
    hangAll(list, rng, { x0: 420, x1: 1890, y0: 30, y1: 330 });
    for (let t = 0; t < 6; t += DT) stepSparks(list, DT, { ...calm, time: 0, hang: true });
    expect(list).toHaveLength(40);
    expect(list.every((s) => s.x >= 419 && s.x <= 1891 && s.y >= 29 && s.y <= 331)).toBe(true);
    for (let t = 0; t < 3; t += DT) stepSparks(list, DT, calm);
    expect(list).toHaveLength(0);
  });
});
