import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { lineOf, penAt, price, priceOf, signature, strike, track } from "./handwriting";
import { NAPKIN_PEN_DEFAULTS, parseNapkinPenParams } from "./params";
import { between, lying, napkinMatrix, onDesk, onScreen, penRotation, shadowOf, writing } from "./table";

describe("the sale", () => {
  it("doubles at every click, two prices a napkin, and starts over", () => {
    expect([0, 1, 2, 9, 10].map(priceOf)).toEqual([20, 40, 80, 10240, 20]);
    expect([0, 1, 2].map(lineOf)).toEqual([0, 1, 0]);
  });
  it("keeps every price, strike and signature on the paper", () => {
    for (let sale = 0; sale < 10; sale++) {
      const line = lineOf(sale);
      const strokes = [...price(priceOf(sale), line, createRng(sale + 1)), ...strike(line, priceOf(sale)), ...signature()];
      for (const p of strokes.flat()) {
        expect(p.a).toBeGreaterThan(0.02);
        expect(p.a).toBeLessThan(0.82);
        expect(p.b).toBeGreaterThan(0.02);
        expect(p.b).toBeLessThan(0.99);
      }
    }
  });
  it("is written stroke by stroke, the pen up in between, in a couple of seconds", () => {
    for (const sale of [1, 3, 9]) {
      const run = track([...strike(0, priceOf(sale - 1)), ...price(priceOf(sale), 1, createRng(4)), ...signature()], 3.4);
      expect(run.seconds).toBeLessThan(3.4);
      let last = { i: 0, j: 0 };
      let ups = 0;
      for (let t = 0; t < run.seconds; t += 0.01) {
        const p = penAt(run, t);
        expect(p.i > last.i || (p.i === last.i && p.j >= last.j)).toBe(true);
        if (p.lift > 0.5) ups++;
        last = p;
      }
      expect(ups).toBeGreaterThan(3);
      expect(penAt(run, run.seconds + 1)).toMatchObject({ i: run.strokes.length - 1, lift: 0 });
    }
  });
});

describe("the desk", () => {
  it("lays the napkin where the pen writes", () => {
    const [mid, u, px] = [{ x: 300, y: 200 }, 110, 220];
    const m = napkinMatrix(mid, u, px).slice(9, -1).split(",").map(Number);
    for (const [a, b] of [[0, 0], [1, 0], [0.4, 0.7], [1, 1]]) {
      const [x, y] = [a * px, b * px];
      const w = m[3] * x + m[7] * y + m[15];
      const d = onDesk(a, b);
      const at = onScreen([d.x, 0, d.z], u);
      expect((m[0] * x + m[4] * y + m[12]) / w).toBeCloseTo(mid.x + at.x, 1);
      expect((m[1] * x + m[5] * y + m[13]) / w).toBeCloseTo(mid.y + at.y, 1);
    }
  });
  it("puts the tip on the paper and keeps the pen one length", () => {
    const p = writing(-0.4, 0.2, 0, 0.6);
    expect(p.mid[0] - p.axis[0]).toBeCloseTo(-0.4);
    expect(p.mid[1] - p.axis[1]).toBeCloseTo(0);
    for (const k of [0, 0.3, 1]) expect(Math.hypot(...between(lying(0.1), p, k, 0.3).axis)).toBeCloseTo(1);
    expect(shadowOf([0.3, 0, 0.1])).toEqual([0.3, 0, 0.1]);
  });
  it("turns the pen without bending it", () => {
    for (const p of [lying(0), lying(0.2), writing(0, 0, 0, 0)]) {
      const r = penRotation(p);
      const column = (i: number) => [r[i], r[i + 3], r[i + 6]];
      const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
      for (const i of [0, 1, 2]) expect(dot(column(i), column(i))).toBeCloseTo(1);
      expect(dot(column(0), column(1))).toBeCloseTo(0);
      expect(dot(column(0), column(2))).toBeCloseTo(0);
    }
  });
});

it("params fall back to the defaults", () => {
  expect(parseNapkinPenParams({ size: "x" })).toEqual(NAPKIN_PEN_DEFAULTS);
});
