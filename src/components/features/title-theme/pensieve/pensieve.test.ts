import { describe, expect, it } from "vitest";
import { BLOOM, calm, createStir, FALL, memory, stirAt } from "./motion";
import { parsePensieveParams, PENSIEVE_DEFAULTS } from "./params";
import { BODY, onPool, POOL_SCREEN_Y, VIEW } from "./space";

describe("pensieve", () => {
  it("a drop falls, blooms, finds a room, thins out, and the memory is itself again", () => {
    const rest = memory(-1);
    expect(rest).toEqual({ drop: null, ink: -1, veil: 0, scene: 0, glow: 1 });
    expect(memory(0).drop).toBe(1);
    expect(memory(FALL * 0.99).drop).toBeLessThan(0.05);
    expect(memory(FALL + 1)).toMatchObject({ drop: null, scene: 0, veil: 1 });
    expect(memory(FALL + 2.6).scene).toBe(1);
    expect(memory(FALL + 2.6).glow).toBeLessThan(0.5);
    const end = memory(FALL + BLOOM - 0.01);
    expect(end.veil).toBeLessThan(0.01);
    expect(end.scene).toBe(0);
    expect(end.glow).toBeCloseTo(1, 1);
    expect(memory(FALL + BLOOM)).toEqual(rest);
  });
  it("the pointer stirs only near the pool, and it calms down", () => {
    const s = createStir();
    stirAt(s, 2, 0, 3, 0);
    expect(s.k).toBe(0);
    for (let i = 0; i < 60; i++) stirAt(s, 0.5, 0, 0, 3);
    expect(s.k).toBeGreaterThan(0.6);
    expect(s.k).toBeLessThanOrEqual(1);
    expect(Math.hypot(s.x, s.z)).toBeLessThanOrEqual(0.87);
    let moving = true;
    for (let i = 0; i < 900 && moving; i++) moving = calm(s, 1 / 60);
    expect(moving).toBe(false);
  });
  it("screen points land on the pool the right way round", () => {
    const mid = onPool(0, POOL_SCREEN_Y);
    expect(Math.hypot(mid.x, mid.z)).toBeLessThan(0.02);
    expect(onPool(0.3, POOL_SCREEN_Y).x).toBeGreaterThan(0.3);
    expect(onPool(0, POOL_SCREEN_Y - 0.1).z).toBeGreaterThan(0.1);
    expect(BODY.top).toBeLessThan(VIEW.y + VIEW.h / 2);
    expect(BODY.bottom).toBeGreaterThan(VIEW.y - VIEW.h / 2 - 0.001);
  });
  it("params fall back to the defaults", () => {
    expect(parsePensieveParams({ size: "x" })).toEqual(PENSIEVE_DEFAULTS);
  });
});
