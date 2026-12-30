import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { growCracks } from "./cracks";
import { createPlates, jolt, OVER, SHUT, stepPlates, TURNED, turnOf, unlock } from "./motion";
import { bevelBox, buildParts, CUT, disc, DISCS, packPart, PART_FLOATS, seams } from "./parts";

const parts = buildParts(createRng(1));

describe("the box", () => {
  it("has five plates and a seat on every side, and nothing crosses the turning seam", () => {
    for (let f = 0; f < 4; f++) expect(parts.filter((p) => p.kind === "plate" && p.face === f)).toHaveLength(6);
    for (const p of parts) {
      expect(packPart(p)).toHaveLength(PART_FLOATS);
      if (p.kind === "core" || p.face > 3) continue;
      const [low, high] = [p.c[1] - p.half[1], p.c[1] + p.half[1]];
      expect(p.upper ? low >= CUT : high <= CUT).toBe(true);
    }
    for (const s of seams()) expect(s).toHaveLength(6);
  });
  it("builds closed meshes with unit normals", () => {
    for (const m of [bevelBox(), disc(12)]) {
      expect(Math.max(...m.index)).toBeLessThan(m.verts.length / 9);
      for (let i = 0; i < m.verts.length; i += 9) expect(Math.hypot(m.verts[i + 6], m.verts[i + 7], m.verts[i + 8])).toBeCloseTo(1, 4);
    }
  });
});

describe("the unlocking", () => {
  it("opens, turns a full quarter, and ends as it began", () => {
    expect(unlock(0)).toMatchObject({ open: 0, turn: 0, rise: 0, leak: 1, sky: 0 });
    expect(unlock(TURNED).turn).toBe(1);
    expect(unlock(1).open).toBe(1);
    expect(unlock(1.2).sky).toBeGreaterThan(0.9);
    expect(unlock(SHUT + 0.01)).toMatchObject({ open: 0, rise: 0, turn: 1 });
    expect(unlock(OVER)).toMatchObject({ open: 0, rise: 0, leak: 1, sky: 0 });
    expect(jolt(1)).toBe(0);
    expect(Math.abs(jolt(OVER))).toBeLessThan(0.001);
  });
});

describe("the plates", () => {
  const rot = turnOf(-0.62, 0.44);
  it("lift under a pointer, on the near faces only, and seat again", () => {
    const p = createPlates(parts);
    for (let i = 0; i < 120; i++) stepPlates(p, rot, 1 / 60, { x: -0.4, y: 0 }, 0, null);
    const lift = (face: number) => Math.max(...p.parts.map((q, i) => (q.face === face && q.kind === "plate" ? p.at[i * 3 + 2] : 0)));
    expect(Math.max(lift(0), lift(1))).toBeGreaterThan(0.05);
    expect(lift(5)).toBeLessThan(0.001);
    let speed = 9;
    for (let i = 0; i < 400; i++) speed = stepPlates(p, rot, 1 / 60, null, 0, null);
    expect(speed).toBeLessThan(0.004);
    expect(p.at).toHaveLength((parts.length + DISCS.length) * 3);
  });
  it("turns without stretching", () => {
    for (let c = 0; c < 3; c++) expect(Math.hypot(rot[c * 3], rot[c * 3 + 1], rot[c * 3 + 2])).toBeCloseTo(1, 5);
  });
});

describe("the cracks", () => {
  it("run to the far side and stay in the sky", () => {
    for (let seed = 1; seed < 8; seed++) {
      const cracks = growCracks(createRng(seed), 660, 110, 1440, 160, 1);
      expect(cracks.length).toBeGreaterThan(20);
      expect(cracks.length).toBeLessThan(1500);
      for (const c of cracks) {
        expect(c.y1).toBeLessThanOrEqual(160);
        expect(c.to).toBeGreaterThan(c.from);
      }
    }
  });
});
