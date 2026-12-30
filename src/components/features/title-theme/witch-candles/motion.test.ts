import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { ASPECT, CANDLES, groupIn, SPAN } from "./layout";
import { answer, createRite, KEPT, LEAP, RITE, settled, stepRite, type Rite } from "./motion";
import { parseWitchCandlesParams, WITCH_CANDLES_DEFAULTS } from "./params";

const rng = createRng(3);
const NOBODY = CANDLES.map(() => 0);
const run = (r: Rite, seconds: number, reach: number[] = NOBODY) => {
  let busy = false;
  for (let i = 0; i < seconds * 60; i++) busy = stepRite(r, 1 / 60, reach, KEPT, rng);
  return busy;
};
const burning = (r: Rite) => r.flames.flatMap((f, i) => (f.lit ? [i] : []));

describe("witch-candles", () => {
  it("two burn when nobody is near, and then it sleeps", () => {
    const r = createRite(rng);
    expect(run(r, 6)).toBe(false);
    expect(burning(r)).toEqual(KEPT);
  });
  it("lights one at a time as the hand comes near, and lets them out again later", () => {
    const r = createRite(rng);
    run(r, 3);
    run(r, 0.1, [0.2, 0.9, 0.5, 0.4, 0]);
    expect(burning(r)).toHaveLength(3);
    run(r, 1, [0.2, 0.9, 0.5, 0.4, 0]);
    expect(burning(r)).toHaveLength(5);
    run(r, 12);
    expect(burning(r)).toEqual(KEPT);
  });
  it("a click: up, all out at once, then back one by one, and the feathers are gone", () => {
    const r = createRite(rng);
    run(r, 3);
    answer(r, rng, 12);
    run(r, LEAP - 0.2);
    expect(Math.min(...r.flames.map((f) => f.size.x))).toBeGreaterThan(1.8);
    run(r, 0.6);
    expect(burning(r)).toEqual([]);
    expect(r.plumes.length).toBeGreaterThan(10);
    run(r, RITE - LEAP);
    expect(burning(r)).toHaveLength(5);
    run(r, 20);
    expect(r.plumes).toHaveLength(3);
    expect(r.plumes.every((p) => p.home && p.x === p.home.x && p.y === p.home.y)).toBe(true);
  });
  it("a second click does not start it over", () => {
    const r = createRite(rng);
    answer(r, rng, 4);
    run(r, 0.5);
    const { t } = r;
    answer(r, rng, 4);
    expect(r.t).toBe(t);
  });
  it("reduced motion shows all five burning", () => {
    const r = createRite(rng);
    settled(r);
    settled(r);
    expect(burning(r)).toHaveLength(5);
    expect(r.plumes).toHaveLength(6);
  });
  it("every wick and flame is inside the group's box", () => {
    const body = { left: 40, top: 60, width: 200 * ASPECT, height: 200 }, g = groupIn(body, { left: 0, top: 0, width: 400, height: 400 });
    for (const w of g.wicks) {
      expect(w.x).toBeGreaterThan(body.left);
      expect(w.x).toBeLessThan(body.left + body.width);
      expect(w.y - 0.19 * g.unit).toBeGreaterThan(body.top - 1);
    }
    expect(g.unit * (SPAN.up + SPAN.down)).toBeCloseTo(200);
  });
  it("params fall back to their defaults", () => {
    expect(parseWitchCandlesParams({ feathers: "all" })).toEqual(WITCH_CANDLES_DEFAULTS);
  });
});
