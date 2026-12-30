import { describe, expect, it } from "vitest";
import { createShake, DRINK_SECONDS, EMPTY, FAULT_KINDS, FAULT_SECONDS, order, stepShake, stir, tubeAt } from "./motion";
import { MILKSHAKE_DEFAULTS, parseMilkshakeParams } from "./params";

const DT = 1 / 60;
type S = ReturnType<typeof createShake>;
const settle = (s: S, max = 2000): number => {
  let n = 0;
  while (stepShake(s, DT) && n++ < max);
  return n * DT;
};

describe("the shake", () => {
  it("stands full and asleep until somebody comes", () => {
    const s = createShake();
    expect(stepShake(s, DT)).toBe(false);
    expect(s.drop).toBe(0);
    expect(s.fizz).toBe(0);
  });
  it("is drunk once per click, to the bottom, then waits empty", () => {
    const s = createShake();
    expect(order(s)).toBe(true);
    expect(order(s)).toBe(false);
    let bubbles = 0;
    for (let t = 0; t < DRINK_SECONDS * 0.5; t += DT) {
      stepShake(s, DT);
      bubbles = Math.max(bubbles, s.fizz);
    }
    expect(bubbles).toBe(1);
    expect(s.drop).toBeGreaterThan(EMPTY * 0.5);
    expect(settle(s)).toBeLessThan(5);
    expect(s.phase).toBe("empty");
    expect(s.drop).toBe(EMPTY);
  });
  it("comes back full, exactly as it was", () => {
    const s = createShake();
    order(s);
    settle(s);
    expect(order(s)).toBe(true);
    settle(s);
    expect(s.phase).toBe("full");
    expect(s.drop).toBe(0);
    expect(order(s)).toBe(true);
  });
  it("never sinks below the glass or rises out of it", () => {
    const s = createShake();
    order(s);
    for (let i = 0; i < 600; i++) {
      stepShake(s, DT);
      if (s.phase === "empty") order(s);
      expect(s.drop).toBeGreaterThanOrEqual(-0.001);
      expect(s.drop).toBeLessThan(EMPTY + 0.03);
    }
  });
  it("the straws lean to the pointer, stay there, and come back", () => {
    const s = createShake();
    stir(s, 3, 1);
    settle(s);
    expect(s.straw).toEqual({ x: 1, v: 0 });
    stir(s, 0, 0);
    expect(settle(s)).toBeLessThan(6);
    expect(s.straw.x).toBe(0);
  });
});

describe("the neon", () => {
  it("drops out and always catches itself again", () => {
    for (let kind = 0; kind < FAULT_KINDS; kind++) {
      expect(tubeAt(kind, -1)).toBe(1);
      expect(tubeAt(kind, 0)).toBeLessThan(0.6);
      expect(tubeAt(kind, FAULT_SECONDS)).toBe(1);
    }
  });
  it("params fall back to the defaults", () => {
    expect(parseMilkshakeParams({ neon: "x" })).toEqual(MILKSHAKE_DEFAULTS);
  });
});
