import { describe, expect, it } from "vitest";
import { FIGURES, STRIDE, foldState, loadFigure, spreadCorners } from "./fold-mesh";
import { REFOLD, createPaper, draught, refoldState, startRefold, stepPaper } from "./motion";
import { noteLanes } from "./notes";

describe("origami folds", () => {
  it("every figure opens to the same flat square, without stretching the paper", () => {
    for (const id of FIGURES) {
      const m = loadFigure(id);
      const state = new Float32Array(m.verts * 3);
      foldState(m, 1, 0, state);
      for (let v = 0; v < m.verts; v++) {
        expect(Math.abs(state[v * 3 + 2])).toBeLessThan(0.001);
        expect(state[v * 3] + 0.5).toBeCloseTo(m.uv[v * 2], 2);
        expect(state[v * 3 + 1] + 0.5).toBeCloseTo(m.uv[v * 2 + 1], 2);
      }
      expect(Math.max(...m.tris)).toBeLessThan(m.verts);
      expect(m.sky.length).toBe(m.tris.length * 2);
      const out = new Float32Array(m.tris.length * STRIDE);
      spreadCorners(m, state, 1, out);
      expect(out.every(Number.isFinite)).toBe(true);
    }
  });
});

describe("origami motion", () => {
  it("a refold ends on the next figure, folded, and comes to rest", () => {
    const p = createPaper();
    startRefold(p);
    let steps = 0;
    while (stepPaper(p, 1 / 60, 3) && steps < 2000) steps++;
    expect(p.figure).toBe(1);
    expect(p.t).toBe(-1);
    expect(steps).toBeLessThan(12 * 60);
  });
  it("is a flat sheet when the figures change places", () => {
    expect(refoldState(REFOLD / 2).open).toBe(1);
    expect(refoldState(0).open).toBe(0);
    expect(refoldState(-1)).toEqual({ open: 0, lift: 0, flip: 0 });
  });
  it("a still pointer moves nothing", () => {
    const p = createPaper();
    draught(p, 1, 1, 0);
    expect(stepPaper(p, 1 / 60, 3)).toBe(false);
  });
});

describe("banknotes", () => {
  it("fall between the prop and the cast, or at the right edge", () => {
    const lanes = noteLanes(5, 790, 980, 1440, false);
    expect(lanes).toHaveLength(5);
    for (const l of lanes) expect(l.x + l.w <= 990 || l.x > 1300).toBe(true);
  });
});
