import { describe, expect, it } from "vitest";
import { letterGround } from "./ground";
import { buildNiffler, HAIR_SIZES, SOLID_SIZES, type NifflerParts } from "./niffler-body";
import { BONES } from "./niffler-bones";
import { len, sub, joint, type V3 } from "./vec";

const sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);

describe("his body", () => {
  const work = buildNiffler(3000);
  let r = work.next();
  while (!r.done) r = work.next();
  const { solid, hair }: NifflerParts = r.value;

  it("is whole, and hangs on bones that exist", () => {
    const verts = solid.data.length / sum(SOLID_SIZES);
    expect(verts).toBeLessThan(65536);
    expect(solid.index.reduce((a, b) => Math.max(a, b), 0)).toBeLessThan(verts);
    expect(solid.data.every(Number.isFinite)).toBe(true);
    expect(solid.skin).toHaveLength(verts * 8);
    for (let i = 0; i < solid.skin.length; i += 8) for (let k = 0; k < 4; k++) expect(solid.skin[i + k]).toBeLessThan(BONES);
  });
  it("wears about the coat that was asked for", () => {
    expect(hair.count).toBeGreaterThan(2000);
    expect(hair.count).toBeLessThanOrEqual(3200);
    expect(hair.data.length).toBeGreaterThanOrEqual(hair.count * sum(HAIR_SIZES));
    expect(hair.data.every(Number.isFinite)).toBe(true);
  });
  it("bends its limbs without stretching them", () => {
    const [a, c]: V3[] = [[0, 0, 0], [8, -9, 1]];
    const elbow = joint(a, c, 8, 9, [-1, 0, 0]);
    expect(len(sub(elbow, a))).toBeCloseTo(8, 4);
    expect(len(sub(c, elbow))).toBeCloseTo(9, 4);
  });
});

describe("the tops of the letters", () => {
  const ink = { left: 50, top: 100, width: 400, height: 120 };
  const tops = Float32Array.from({ length: 200 }, (_, i) => (i % 40 < 34 ? 5 : Infinity));
  const g = letterGround(ink, tops, 1);
  it("carry him over the gaps", () => {
    for (let x = 60; x < 440; x += 7) expect(Math.abs(g.body(x) + 110)).toBeLessThan(8);
  });
  it("give a foot hold on a letter, not in the gap", () => {
    for (let x = 60; x < 420; x += 5) expect(g.foot(x)[1]).toBeCloseTo(-110, 1);
  });
});
