import { describe, expect, it } from "vitest";
import { CLOSE_MS, OPEN_MS, SHUT_MS, easeInOut, easeOutSettle, lidAngle, reopensAt, type Lid } from "./lid";

describe("the lid", () => {
  it("closes gently over 0.5 s, stays shut 1.5 s, and reopens with a small overshoot", () => {
    const open = 1.8;
    const lid: Lid = { phase: "closing", t0: 0, phi: open };
    const trace: number[] = [];
    for (let t = 0; t <= CLOSE_MS + SHUT_MS + OPEN_MS + 100; t += 16) {
      lidAngle(lid, t, open);
      trace.push(lid.phi);
      if (t === 16 * 40) expect(reopensAt(lid)).not.toBeNull();
    }
    expect(lid.phase).toBe("open");
    expect(Math.max(...trace)).toBeGreaterThan(open * 1.02);
    expect(Math.max(...trace)).toBeLessThan(open * 1.12);
    // No snap: neighbouring frames never jump by more than ~12 degrees while closing.
    for (let i = 1; i < 32; i++) expect(Math.abs(trace[i] - trace[i - 1])).toBeLessThan(0.21);
  });
  it("eases at both ends", () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.02)).toBeLessThan(0.001);
    expect(easeOutSettle(1)).toBeCloseTo(1);
    expect(easeOutSettle(0)).toBeCloseTo(0);
  });
});
