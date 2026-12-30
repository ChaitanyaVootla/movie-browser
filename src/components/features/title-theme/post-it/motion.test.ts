import { describe, expect, it } from "vitest";
import { canWrite, layoutNote, NOTES, penAt } from "./hand";
import { penMesh, sheetMesh } from "./meshes";
import { createDesk, LINES, press, signed, stepDesk } from "./motion";
import { parsePostItParams, POST_IT_DEFAULTS } from "./params";

const scripts = NOTES.map((n, i) => layoutNote(n, 1416 + i * 31));
const calm = { left: 0, right: 0.16 };

describe("post-it hand", () => {
  it("has a letter for everything it writes and keeps it on the paper", () => {
    for (const line of NOTES.flat()) expect(canWrite(line)).toBe(true);
    for (const s of scripts) {
      expect(s.parts).toHaveLength(LINES + 2);
      for (const p of s.path) {
        expect(p.u).toBeGreaterThan(0.02);
        expect(p.u).toBeLessThan(0.985);
        expect(p.v).toBeGreaterThan(0.02);
        expect(p.v).toBeLessThan(0.98);
      }
    }
  });
  it("the clock only runs forward, from 0 to 1", () => {
    const { path, parts } = scripts[0];
    for (let i = 1; i < path.length; i++) expect(path[i].t).toBeGreaterThanOrEqual(path[i - 1].t);
    expect(path[path.length - 1].t).toBeCloseTo(1);
    expect(parts[0].from).toBe(0);
    expect(penAt(scripts[0], 1).up).toBe(0);
  });
});

describe("post-it desk", () => {
  const run = (d: ReturnType<typeof createDesk>, seconds: number, fresh = () => scripts[1], which = 0) => {
    let script = scripts[which];
    let moving = true;
    let i = 0;
    for (; i < seconds * 60 && moving; i++)
      moving = stepDesk(d, 1 / 60, calm, script, () => {
        script = fresh();
        d.under = d.note;
        d.note += 1;
        return script;
      });
    return { moving, seconds: i / 60 };
  };
  it("a click writes the last vow and both names, then everything rests", () => {
    const d = createDesk(scripts[0], 3);
    expect(press(d)).toBe(true);
    expect(press(d)).toBe(false);
    const end = run(d, 12);
    expect(signed(d)).toBe(true);
    expect(d.written).toBeCloseTo(1);
    expect(end.moving).toBe(false);
    expect(end.seconds).toBeLessThan(8);
  });
  it("on a signed note the next click lays a fresh one and writes three lines", () => {
    const d = createDesk(scripts[0], LINES + 2);
    d.written = 1;
    press(d);
    const end = run(d, 14);
    expect(d.note).toBe(1);
    expect(d.under).toBe(0);
    expect(d.done).toBe(3);
    expect(d.height).toBe(0);
    expect(end.moving).toBe(false);
  });
  it("meshes are closed sets of triangles and params fall back", () => {
    for (const m of [sheetMesh(4), penMesh(8)]) expect(m.index.length % 3).toBe(0);
    expect(parsePostItParams({ size: "x" })).toEqual(POST_IT_DEFAULTS);
  });
});
