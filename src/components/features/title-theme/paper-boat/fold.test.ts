import { describe, expect, it } from "vitest";
import { BOAT, CORNERS, FACETS, FLAT, foldingAt, foldSheet, HALF_TALL, openingAt, PAGE, sheetMesh, MESH_STRIDE, TIP } from "./fold";

const dist = (p: Float32Array, i: number, j: number) => Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2]);
/** The worst stretch of any facet's edge against the flat page. */
function stretch(p: Float32Array): number {
  let worst = 0;
  for (const { corners } of FACETS)
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
      const [a, b] = [corners[i], corners[j]];
      const flat = Math.hypot(PAGE[a][0] - PAGE[b][0], PAGE[a][1] - PAGE[b][1]);
      worst = Math.max(worst, Math.abs(dist(p, a, b) - flat));
    }
  return worst;
}

describe("the sheet", () => {
  const p = new Float32Array(CORNERS * 3);
  it("covers the whole page with its facets", () => {
    const area = FACETS.reduce((sum, { corners: [a, b, c] }) => sum + Math.abs((PAGE[b][0] - PAGE[a][0]) * (PAGE[c][1] - PAGE[a][1]) - (PAGE[c][0] - PAGE[a][0]) * (PAGE[b][1] - PAGE[a][1])) / 2, 0);
    expect(area).toBeCloseTo(4 * HALF_TALL, 6);
  });
  it("is the flat page before the first fold", () => {
    foldSheet(FLAT, p);
    PAGE.forEach(([u, v], i) => {
      expect(p[i * 3]).toBeCloseTo(u, 5);
      expect(p[i * 3 + 1]).toBeCloseTo(-v, 5);
      expect(Math.abs(p[i * 3 + 2])).toBeLessThan(1e-5);
    });
  });
  it("never stretches while it is folded, step by step", () => {
    const steps = ["half", "corners", "brims", "square", "points", "packet", "pull"] as const;
    const f = { ...FLAT };
    for (const step of steps)
      for (let k = 0; k <= 10; k++) {
        f[step] = k / 10;
        expect(stretch(foldSheet(f, p)), `${step} ${k / 10}`).toBeLessThan(1e-4);
      }
    expect(stretch(foldSheet(BOAT, p))).toBeLessThan(1e-4);
  });
  it("ends as a boat: tips up and out, taller than nothing else", () => {
    foldSheet(BOAT, p);
    expect(TIP.x).toBeGreaterThan(0.75);
    expect(p[13 * 3]).toBeCloseTo(TIP.x, 4);
    expect(p[13 * 3 + 1]).toBeGreaterThan(p[1] - 0.01);
  });
  it("folds and comes apart in one go, start to end", () => {
    expect(foldingAt(0).folds).toEqual(FLAT);
    expect(foldingAt(3).done).toBe(true);
    expect(openingAt(0).folds).toEqual(BOAT);
    expect(openingAt(9.5).folds).toEqual(FLAT);
  });
  it("makes a mesh with whole triangles", () => {
    expect(sheetMesh(3).length).toBe(FACETS.length * 9 * 3 * MESH_STRIDE);
  });
});
