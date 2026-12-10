import { describe, expect, it } from "vitest";
import { curl, detectCircling, headingTurn, prunePath, type PathSample } from "./gesture";

function circle(cx: number, cy: number, r: number, turns: number, n: number, cw = true, t0 = 0): PathSample[] {
  const out: PathSample[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (cw ? 1 : -1) * (i / n) * turns * Math.PI * 2;
    out.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), t: t0 + i * 0.016 });
  }
  return out;
}
const opts = { minR: 30, maxR: 160 };

describe("detectCircling", () => {
  it("finds a full clockwise circle with its centre, radius and spin", () => {
    const c = detectCircling(circle(300, 200, 70, 1, 60), opts);
    expect(c).not.toBeNull();
    expect(c?.spin).toBe(1);
    expect(Math.abs((c?.x ?? 0) - 300)).toBeLessThan(10);
    expect(Math.abs((c?.y ?? 0) - 200)).toBeLessThan(10);
    expect(Math.abs((c?.r ?? 0) - 70)).toBeLessThan(8);
  });

  it("reads the spin of a counter-clockwise circle", () => {
    expect(detectCircling(circle(300, 200, 70, 1, 60, false), opts)?.spin).toBe(-1);
  });

  it("ignores half a circle, a straight line and a zigzag", () => {
    expect(detectCircling(circle(300, 200, 70, 0.5, 40), opts)).toBeNull();
    const line = Array.from({ length: 40 }, (_, i) => ({ x: i * 10, y: 100, t: i * 0.016 }));
    expect(detectCircling(line, opts)).toBeNull();
    const zig = Array.from({ length: 60 }, (_, i) => ({ x: i * 8, y: 100 + (i % 2 ? 20 : -20), t: i * 0.016 }));
    expect(detectCircling(zig, opts)).toBeNull();
  });

  it("does not let a straight approach move the centre", () => {
    const approach = Array.from({ length: 20 }, (_, i) => ({ x: 600 - i * 15, y: 200, t: i * 0.016 }));
    const loop = circle(300, 200, 70, 1, 60, true, 0.33);
    const c = detectCircling([...approach, ...loop], opts);
    expect(c).not.toBeNull();
    expect(Math.abs((c?.x ?? 0) - 300)).toBeLessThan(12);
  });

  it("rejects circles too small or too big", () => {
    expect(detectCircling(circle(300, 200, 12, 1, 60), opts)).toBeNull();
    expect(detectCircling(circle(300, 200, 400, 1, 60), opts)).toBeNull();
  });
});

describe("path upkeep", () => {
  it("drops old samples and those before a pause", () => {
    const p: PathSample[] = [{ x: 0, y: 0, t: 0 }, { x: 5, y: 0, t: 1 }, { x: 10, y: 0, t: 1.5 }, { x: 15, y: 0, t: 1.52 }];
    prunePath(p, 1.6);
    expect(p.map((s) => s.t)).toEqual([1.5, 1.52]);
  });

  it("measures how far round a partial circle has gone", () => {
    const q = circle(0, 0, 60, 0.5, 40);
    expect(curl(q)).toBeGreaterThan(0.4);
    expect(curl(q)).toBeLessThan(0.6);
    expect(Math.abs(headingTurn(q).turn)).toBeGreaterThan(2.5);
  });
});
