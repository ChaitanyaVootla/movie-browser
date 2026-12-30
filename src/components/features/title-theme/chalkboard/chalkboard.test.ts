import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { measure, wrap, writeRow } from "./letters";
import { layRows, LINES, trace } from "./lines";
import { CHALKBOARD_DEFAULTS, parseChalkboardParams } from "./params";
import { createScribe, eraserAt, mend, smudge, stepScribe, wipeAll, WIPE_SECONDS } from "./scribe";

const desk = { left: 10, top: 10, width: 280, height: 158 };
const phone = { left: 5, top: 5, width: 132, height: 78 };

describe("chalkboard writing", () => {
  it("has a glyph for every letter of every line", () => {
    for (const line of LINES)
      for (const ch of line) if (ch !== " ") expect(writeRow(ch, 0, 0, 10, 1, () => 0.5).length, `${line}: ${ch}`).toBeGreaterThan(0);
  });
  it("wraps without losing words", () => {
    expect(wrap(LINES[2], 3).join(" ")).toBe(LINES[2]);
    expect(Math.max(...wrap(LINES[2], 2).map(measure))).toBeLessThan(measure(LINES[2]) * 0.65);
  });
  it.each([["desk", desk, 7], ["phone", phone, 6]] as const)("every line stays on the slate (%s)", (_, slate, wanted) => {
    for (const line of LINES) {
      const rows = layRows(line, slate, wanted, createRng(1));
      expect(rows.length).toBeGreaterThanOrEqual(3);
      for (const row of rows)
        for (const p of row.strokes.flat()) {
          expect(p.x, line).toBeGreaterThan(slate.left);
          expect(p.x, line).toBeLessThan(slate.left + slate.width);
          expect(p.y, line).toBeGreaterThan(slate.top - 1);
          expect(p.y, line).toBeLessThan(slate.top + slate.height * 0.99);
        }
    }
  });
  it("traces a row in pieces that add up to its length", () => {
    const [row] = layRows(LINES[0], desk, 7, createRng(3));
    let sum = 0;
    for (let i = 0; i < 10; i++) trace(row, (row.length * i) / 10, (row.length * (i + 1)) / 10, (a, b) => void (sum += Math.hypot(a.x - b.x, a.y - b.y)));
    expect(sum).toBeCloseTo(row.length, 3);
  });
});

describe("chalkboard scribe", () => {
  const run = (s: ReturnType<typeof createScribe>, seconds: number, rng: () => number) => {
    for (let t = 0; t < seconds; t += 1 / 60) stepScribe(s, 1 / 60, desk, 7, rng, {});
  };
  it("a click wipes and writes the next line, full again, once", () => {
    const rng = createRng(5);
    const s = createScribe(desk, 7, 0, rng);
    expect(wipeAll(s)).toBe(true);
    expect(wipeAll(s)).toBe(false);
    run(s, WIPE_SECONDS + 0.1, rng);
    expect(s.line).toBe(1);
    run(s, 9, rng);
    expect(s.done).toEqual(s.rows.map((r) => r.length));
    expect(stepScribe(s, 1 / 60, desk, 7, rng, {})).toBe(false);
  });
  it("mends only the rows a hand smudged", () => {
    const rng = createRng(6);
    const s = createScribe(desk, 7, 0, rng);
    run(s, 40, rng);
    const y = s.rows[2].top + s.rows[2].height / 2;
    for (let i = 0; i < 6; i++) smudge(s, y, 0.09);
    expect(mend(s)).toBe(true);
    expect(s.jobs.map((j) => j.row)).toEqual([2]);
    run(s, 2, rng);
    expect(s.done[2]).toBe(s.rows[2].length);
    expect(mend(s)).toBe(false);
  });
  it("the eraser starts and ends on the slate and covers its height", () => {
    const ys = Array.from({ length: 60 }, (_, i) => eraserAt((WIPE_SECONDS * i) / 59).y);
    expect(ys[0]).toBe(0);
    expect(ys[59]).toBe(1);
    expect(Math.max(...ys)).toBeLessThanOrEqual(1);
  });
  it("params fall back to the defaults", () => {
    expect(parseChalkboardParams({ size: "x", line: 99 })).toEqual({ ...CHALKBOARD_DEFAULTS, line: 7 });
  });
});
