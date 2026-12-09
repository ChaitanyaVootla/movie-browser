import { describe, expect, it } from "vitest";
import { KINDS } from "./kinds";
import {
  applySettings,
  particleCount,
  resolveSettings,
  sceneAlpha,
  settingsColors,
  simulateScene,
  spawnScene,
  windVector,
} from "./settings";
import type { Env, FxColors } from "./types";

const env = (over: Partial<Env> = {}): Env => ({
  w: 1440,
  h: 540,
  dpr: 1,
  t: 0,
  dt: 0,
  scrollVel: 0,
  lag: 0,
  desktop: true,
  artH: 540,
  zone: "full",
  bandTop: 0,
  exit: 0,
  companion: null,
  windX: 0,
  windY: 0,
  ...over,
});

const colors: FxColors = { accent: [234, 36, 52], secondary: [120, 170, 240] };

describe("resolveSettings", () => {
  it("is the identity (today's look) when settings are undefined", () => {
    const r = resolveSettings(undefined);
    expect(r).toEqual({ intensity: 1, density: 1, speed: 1, scale: 1, color: undefined, wind: null, seed: null, mist: true, band: null });
  });

  it("clamps to the documented ranges", () => {
    const r = resolveSettings({ intensity: 5, density: -1, speed: 0, scale: 9 });
    expect(r.intensity).toBe(1.5);
    expect(r.density).toBe(0);
    expect(r.speed).toBe(0.25);
    expect(r.scale).toBe(2);
  });

  it("keeps the edge values (intensity 0, density 0, speed 0.25) without NaN", () => {
    const r = resolveSettings({ intensity: 0, density: 0, speed: 0.25 });
    expect(r).toMatchObject({ intensity: 0, density: 0, speed: 0.25 });
    expect(Object.values(r).some((v) => typeof v === "number" && Number.isNaN(v))).toBe(false);
  });
});

describe("density", () => {
  it("density 0 yields 0 particles, even for kinds with a minimum count", () => {
    for (const kind of ["snow", "fog", "orbs", "rain", "sand"] as const) {
      expect(particleCount(applySettings(KINDS[kind], { density: 0 }), env())).toBe(0);
    }
  });

  it("undefined settings keep today's count, density 2 doubles it", () => {
    const today = particleCount(KINDS.snow, env());
    expect(today).toBeGreaterThan(0);
    expect(particleCount(applySettings(KINDS.snow, undefined), env())).toBe(today);
    expect(particleCount(applySettings(KINDS.snow, { density: 2 }), env())).toBe(today * 2);
  });
});

describe("intensity", () => {
  it("scales the scene alpha; intensity 0 draws nothing", () => {
    expect(sceneAlpha(0, 1)).toBe(1);
    expect(sceneAlpha(0, 0)).toBe(0);
    expect(sceneAlpha(0, 1.5)).toBe(1.5);
    expect(sceneAlpha(1, 1)).toBe(0); // fully scrolled out
  });
});

describe("color", () => {
  it("undefined keeps the title's colors", () => {
    expect(settingsColors(colors, undefined)).toEqual(colors);
  });
  it("picks one tint source for both roles", () => {
    expect(settingsColors(colors, "secondary")).toEqual({ accent: colors.secondary, secondary: colors.secondary });
    expect(settingsColors(colors, "accent")).toEqual({ accent: colors.accent, secondary: colors.accent });
    const white = settingsColors(colors, "white");
    expect(white.accent).toEqual(white.secondary);
    expect(Math.min(...white.accent)).toBeGreaterThan(220);
  });
});

describe("wind", () => {
  it("is zero when unset; degrees run clockwise from blowing right", () => {
    expect(windVector(null)).toEqual({ x: 0, y: 0 });
    const right = windVector(0);
    expect(right.x).toBeGreaterThan(0);
    expect(Math.abs(right.y)).toBeLessThan(1e-9);
    const down = windVector(90);
    expect(down.y).toBeGreaterThan(0);
    expect(Math.abs(down.x)).toBeLessThan(1e-9);
  });
});

describe("seed", () => {
  it("makes spawns deterministic: identical positions across two runs", () => {
    const a = spawnScene("snow", { seed: 7 }, colors, env());
    const b = spawnScene("snow", { seed: 7 }, colors, env());
    expect(a.length).toBeGreaterThan(10);
    expect(a).toEqual(b);
  });

  it("different seeds give different scenes", () => {
    const a = spawnScene("petals", { seed: 7 }, colors, env());
    const b = spawnScene("petals", { seed: 8 }, colors, env());
    expect(a).not.toEqual(b);
  });

  it("density 0 spawns nothing and does not throw", () => {
    expect(spawnScene("fog", { density: 0, seed: 1 }, colors, env())).toEqual([]);
  });
});

describe("wind never empties a scene", () => {
  // A strong wind against a kind's own motion (rising kinds blown down,
  // falling kinds blown up) must not push every particle out for good.
  const inside = (ps: { x: number; y: number }[], e: Env) => ps.filter((p) => p.x >= 0 && p.x <= e.w && p.y >= 0 && p.y <= e.h).length;

  it.each([
    ["lanterns", 90],
    ["orbs", 90],
    ["spores", 90],
    ["bubbles", 90],
    ["smoke", 90],
    ["snow", 270],
    ["ash", 270],
    ["petals", 270],
  ] as const)("%s with wind %i keeps particles on the canvas after 240 s", (kind, wind) => {
    const e = env({ zone: "stage" });
    const ps = simulateScene(kind, { wind, seed: 3 }, colors, e, 240);
    expect(ps.length).toBeGreaterThan(0);
    expect(inside(ps, e)).toBeGreaterThan(0);
  });

  it("without wind the simulation is unchanged by the wind code path", () => {
    const a = simulateScene("lanterns", { seed: 5 }, colors, env(), 10);
    const b = simulateScene("lanterns", { seed: 5, wind: undefined }, colors, env(), 10);
    expect(a).toEqual(b);
  });
});
