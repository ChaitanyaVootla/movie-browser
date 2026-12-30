import { describe, expect, it } from "vitest";
import { Ball, Letters, turned, type Room, type Turn } from "./ball";

/** One big square letter, 100 to 300 wide, 100 to 300 high. */
const box = (x: number, y: number) => {
  const [dx, dy] = [Math.abs(x - 200) - 100, Math.abs(y - 200) - 100];
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(0, Math.max(dx, dy));
};
const room = (hits: number[]): Room => ({ home: { x: 420, y: 220 }, r: 80, floor: 300, left: 0, right: 760, toLetters: box, hit: (_x, _y, v) => hits.push(v) });
const rest = (b: Ball, most = 25) => {
  for (let t = 0; t < most; t += 1 / 60) if (!b.step(1 / 60)) return t;
  return Infinity;
};

describe("the marble", () => {
  it("knocks against the letter and rolls home", () => {
    const hits: number[] = [];
    const b = new Ball(room(hits));
    b.push(-700, 0);
    expect(rest(b)).toBeLessThan(12);
    expect(hits.length).toBeGreaterThan(0);
    expect([b.x, b.y]).toEqual([420, 220]);
  });
  it("comes home from the far side of the letters and never sinks into them", () => {
    const b = new Ball(room([]));
    b.push(-500, -1500);
    for (let i = 0; i < 240; i++) {
      b.step(1 / 60);
      if (b.flight <= 0) expect(box(b.x, b.y)).toBeGreaterThan(40);
    }
    expect(rest(b)).toBeLessThan(20);
    expect(b.x).toBe(420);
  });
  it("keeps a clean rotation", () => {
    let m: Turn = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    for (let i = 0; i < 2000; i++) m = turned(m, 0.05, 0.03, -0.04);
    expect(m[0] * m[3] + m[1] * m[4] + m[2] * m[5]).toBeCloseTo(0, 2);
  });
  it("hands a knock on from B to M", () => {
    const l = new Letters();
    l.knock(2, -220);
    let far = 0;
    let moves = true;
    for (let i = 0; i < 600 && moves; i++) {
      moves = l.step(1 / 60, 2);
      far = Math.min(far, l.at[0]);
    }
    expect(far).toBeLessThan(-2);
    expect(moves).toBe(false);
  });
});
