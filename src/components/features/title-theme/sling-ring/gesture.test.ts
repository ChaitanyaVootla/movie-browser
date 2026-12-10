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
  it("needs TWO full circles: one and a half do nothing, two open it", () => {
    expect(detectCircling(circle(300, 200, 70, 1, 60), opts)).toBeNull();
    expect(detectCircling(circle(300, 200, 70, 1.5, 90), opts)).toBeNull();
    expect(detectCircling(circle(300, 200, 70, 1.97, 118), opts)).toBeNull();
    expect(detectCircling(circle(300, 200, 70, 2.05, 123), opts)).not.toBeNull();
  });

  it("restarts the count when the pointer reverses", () => {
    const back = circle(300, 200, 70, 1.2, 72, false);
    const t = back[back.length - 1].t;
    const forward = circle(300, 200, 70, 1.2, 72, true, t + 0.016);
    expect(detectCircling([...back, ...forward], opts)).toBeNull();
  });

  it("finds two clockwise circles with their centre, radius and spin", () => {
    const c = detectCircling(circle(300, 200, 70, 2.05, 123), opts);
    expect(c).not.toBeNull();
    expect(c?.spin).toBe(1);
    expect(Math.abs((c?.x ?? 0) - 300)).toBeLessThan(10);
    expect(Math.abs((c?.y ?? 0) - 200)).toBeLessThan(10);
    expect(Math.abs((c?.r ?? 0) - 70)).toBeLessThan(8);
  });

  it("reads the spin of a counter-clockwise circle", () => {
    expect(detectCircling(circle(300, 200, 70, 2.05, 123, false), opts)?.spin).toBe(-1);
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
    const loop = circle(300, 200, 70, 2.05, 123, true, 0.33);
    const c = detectCircling([...approach, ...loop], opts);
    expect(c).not.toBeNull();
    expect(Math.abs((c?.x ?? 0) - 300)).toBeLessThan(12);
  });

  it("rejects circles too small or too big", () => {
    expect(detectCircling(circle(300, 200, 12, 2.05, 123), opts)).toBeNull();
    expect(detectCircling(circle(300, 200, 400, 2.05, 123), opts)).toBeNull();
  });
});

describe("path upkeep", () => {
  it("drops old samples and those before a pause", () => {
    const p: PathSample[] = [{ x: 0, y: 0, t: 0 }, { x: 5, y: 0, t: 1 }, { x: 10, y: 0, t: 1.5 }, { x: 15, y: 0, t: 1.52 }];
    prunePath(p, 1.6, 1.6);
    expect(p.map((s) => s.t)).toEqual([1.5, 1.52]);
  });

  it("measures how far the two circles have built up (the trail grows with it)", () => {
    const q = circle(0, 0, 60, 1, 60);
    expect(curl(q)).toBeGreaterThan(0.4);
    expect(curl(q)).toBeLessThan(0.6);
    expect(curl(circle(0, 0, 60, 2.2, 130))).toBe(1);
    expect(Math.abs(headingTurn(q).turn)).toBeGreaterThan(5.5);
  });
});
