import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { parseWingParams, WING_DEFAULTS } from "./params";
import { SHOULDER } from "./draw";
import { along, bones, createFeathers, createWings, HOLD_S, place, ruffle, scaleOf, seen, stepWings, unfold } from "./wing";

const DT = 1 / 60;
const tip = (spread: number) => {
  const b = bones(spread);
  const outer = createFeathers(createRng(1)).find((f) => f.kind === "primary" && f.at === 3);
  if (!outer) throw new Error("no outer primary");
  outer.open.x = spread;
  const p = place(outer, b);
  const far = outer.length * seen(outer);
  const k = scaleOf(spread);
  return { x: (SHOULDER + p.x + Math.cos(p.angle) * far) * k, y: (p.y + Math.sin(p.angle) * far) * k };
};

describe("devil wings", () => {
  it("folded, the longest quills run down and meet the other wing's; open, they reach out wide", () => {
    // The quill also bends inward by 0.17 of its length: that takes it past the middle.
    expect(tip(0).x).toBeLessThan(0.3);
    expect(tip(0).y).toBeLessThan(-1);
    expect(tip(1).y).toBeGreaterThan(0.6);
    // The runner keeps an open wing off the faces by this reach.
    expect(tip(1).x).toBeGreaterThan(2);
    expect(tip(1).x).toBeLessThan(2.35);
  });
  it("quills are long and slim against the feathers over their roots", () => {
    const f = createFeathers(createRng(5));
    const mean = (kind: string) => f.filter((x) => x.kind === kind).reduce((n, x, _, a) => n + x.length / a.length, 0);
    expect(mean("primary")).toBeGreaterThan(mean("covert") * 3);
    expect(mean("secondary")).toBeGreaterThan(mean("small") * 4);
  });
  it("the arm is one smooth curve: no jump at the elbow or the wrist", () => {
    for (const spread of [0, 0.5, 1]) {
      const b = bones(spread);
      let last = along(b, 0);
      for (let at = 0.01; at <= 3; at += 0.01) {
        const p = along(b, at);
        expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeLessThan(0.02);
        expect(Math.abs(p.angle - last.angle)).toBeLessThan(0.08);
        last = p;
      }
    }
  });
  it("a click dips, opens, holds, folds and sleeps; a second click meanwhile does nothing", () => {
    const w = createWings(createRng(2));
    expect(unfold(w)).toBe(true);
    expect(unfold(w)).toBe(false);
    let [low, high, moving, time] = [0, 0, true, 0];
    while (moving && time < 12) {
      moving = stepWings(w, DT);
      low = Math.min(low, w.arm.x);
      high = Math.max(high, w.arm.x);
      time += DT;
    }
    expect(low).toBeLessThan(-0.01);
    expect(high).toBeGreaterThan(0.95);
    expect(high).toBeLessThan(1.15);
    expect(time).toBeGreaterThan(HOLD_S);
    expect(moving).toBe(false);
    expect(Math.abs(w.arm.x)).toBeLessThan(0.01);
    expect(w.t).toBe(-1);
  });
  it("on a phone they open less far", () => {
    const w = createWings(createRng(2));
    unfold(w);
    let high = 0;
    for (let i = 0; i < 130; i++) {
      stepWings(w, DT, 0.7);
      high = Math.max(high, w.arm.x);
    }
    expect(high).toBeLessThan(0.85);
  });
  it("ruffles only the wing that was touched, then lies flat again", () => {
    const w = createWings(createRng(3));
    ruffle(w.sides[1][40], 3);
    stepWings(w, DT);
    expect(w.ruffled).toEqual([false, true]);
    expect(w.arms).toBe(false);
    let n = 0;
    while (stepWings(w, DT) && n < 600) n++;
    expect(n).toBeLessThan(180);
    expect(w.sides[1][40].ruffle.x).toBe(0);
  });
  it("clumps keep every feather, and the drawn count low", () => {
    const f = createFeathers(createRng(4));
    expect(f.reduce((n, x) => n + 1 + x.mates.length, 0)).toBe(204);
    expect(f.length).toBeLessThan(60);
  });
  it("params fall back to the defaults", () => {
    expect(parseWingParams({ size: "big" })).toEqual(WING_DEFAULTS);
  });
});
