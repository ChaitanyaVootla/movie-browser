import { describe, expect, it } from "vitest";
import { Front, Heat, LINES, V, type Ground } from "./front";

const DESK: Ground = { width: 1440, height: 540, phone: false, ink: { left: 48, top: 128, width: 499, height: 196 }, still: { left: 480, top: 0, width: 960, height: 540 } };
const PHONE: Ground = { width: 390, height: 480, phone: true, ink: { left: 73, top: 186, width: 244, height: 96 }, still: { left: 0, top: 0, width: 390, height: 219 } };
const run = (f: Front, seconds: number, held = 0) => {
  let moves = true;
  for (let t = 0; t < seconds; t += 1 / 60) {
    const a = f.level.step(1 / 60, held);
    moves = f.upright.step(1 / 60, held) || a;
  }
  return moves;
};

describe("where night and day are", () => {
  it.each([["desk", DESK], ["phone", PHONE]])("%s: the first name in the rain, the second in the heat, one face on each side", (_, g) => {
    const f = new Front(g);
    const at = (u: number, v: number) => f.side(g.ink.left + u * g.ink.width, g.ink.top + v * g.ink.height);
    for (const u of [0.12, 0.5, 0.88]) {
      expect(at(u, LINES[0])).toBeLessThan(-12);
      expect(at(u, LINES[2])).toBeGreaterThan(12);
    }
    expect(Math.abs(at(V.x, V.y))).toBeLessThan(12);
    const face = (u: number, v: number) => f.side(g.still.left + u * g.still.width, g.still.top + v * g.still.height);
    expect(face(0.45, 0.3)).toBeLessThan(0);
    expect(face(0.68, 0.3)).toBeGreaterThan(0);
  });
});

describe("the hand and the line", () => {
  it("carries the rain down as far as the hand goes, and the line comes home and sleeps", () => {
    const f = new Front(DESK);
    f.level.press(300, 330, 62, 1);
    expect(f.side(300, 330)).toBeLessThan(0);
    expect(f.side(900, 330)).toBeGreaterThan(0);
    run(f, 0.3, 1);
    expect(f.side(300, 330)).toBeLessThan(0);
    expect(run(f, 9)).toBe(false);
    expect(f.level.off.every((o) => o === 0)).toBe(true);
  });
  it("carries the heat up", () => {
    const f = new Front(DESK);
    f.level.press(300, 70, 62, -1);
    expect(f.side(300, 70)).toBeGreaterThan(0);
  });
  it("stays within its bounds, however often it is hit on one place", () => {
    const f = new Front(DESK);
    for (let i = 0; i < 20; i++) {
      f.level.kick(300, 1050, 120);
      run(f, 0.1);
    }
    expect(Math.max(...f.level.off)).toBeLessThanOrEqual(300);
    expect(run(f, 12)).toBe(false);
  });
});

describe("the letters", () => {
  it("glow at once when the heat reaches them, cool slowly in the rain and hiss", () => {
    const f = new Front(DESK);
    const h = new Heat(f, DESK.ink);
    const name = 4 * 4; // middle column, first name
    expect(h.t[name]).toBe(0);
    f.level.press(DESK.ink.left + DESK.ink.width / 2, 90, 62, -1);
    for (let i = 0; i < 36; i++) h.step(1 / 60, () => undefined);
    expect(h.t[name]).toBeGreaterThan(0.9);
    f.level.off.fill(0);
    let hissed = 0;
    for (let i = 0; i < 36; i++) h.step(1 / 60, () => hissed++);
    expect(h.t[name]).toBeGreaterThan(0.3);
    expect(hissed).toBeGreaterThan(5);
    for (let i = 0; i < 600; i++) h.step(1 / 60, () => undefined);
    expect(h.step(1 / 60, () => undefined)).toBe(false);
  });
});
