import { describe, expect, it } from "vitest";
import { shieldRadius, shieldScene } from "./layout";
import { SHIELD_DEFAULTS, parseShieldParams } from "./params";
import { LEAN, viewOf } from "./pose";
import { createShield, flatShield, nudge, shownPose, stepShield, strike } from "./spin";

const HALF = Math.PI / 2;
const ledge = { ink: { left: 48, top: 245, width: 500, height: 90 }, tops: null, settled: true, width: 1425, height: 540, phone: false };

describe("shield params + layout", () => {
  it("defaults, clamps, never throws", () => {
    expect(parseShieldParams(undefined)).toEqual(SHIELD_DEFAULTS);
    expect(parseShieldParams({ size: 3, x: -1, drop: "0.2" })).toMatchObject({ size: 1.5, x: 0, drop: 0.2 });
  });
  it("is plainly visible and stays under the navbar", () => {
    expect(shieldRadius(540, false, 1, 1e6) * 2).toBeGreaterThanOrEqual(540 * 0.2);
    expect(shieldRadius(408, true, 1, 1e6) * 2).toBeGreaterThanOrEqual(68);
    const s = shieldScene(ledge, SHIELD_DEFAULTS);
    expect(s.y - 2 * s.R).toBeGreaterThanOrEqual(64);
    expect(s.x).toBeCloseTo(48 + 500 * 0.8);
    const tight = shieldScene({ ...ledge, ink: { ...ledge.ink, top: 150 } }, SHIELD_DEFAULTS);
    expect(tight.y - 2 * tight.R).toBeGreaterThanOrEqual(64);
  });
});

describe("shield view", () => {
  it("leaning, it faces the viewer upright: a slightly squashed disc standing on its rim", () => {
    const v = viewOf({ alpha: LEAN, phi: 0, rho: 0 });
    expect(v.nz).toBeGreaterThan(0.8);
    expect(v.a).toBeCloseTo(1);
    expect(v.b).toBeCloseTo(0);
    expect(v.d).toBeGreaterThan(0.8);
    expect(v.d).toBeLessThan(1);
    // Its centre is above its contact point.
    expect(v.cy).toBeLessThan(-0.8);
    expect(v.cx).toBeCloseTo(0);
  });
  it("turned half round on its edge it shows its back, edge on in between", () => {
    expect(viewOf({ alpha: HALF, phi: Math.PI, rho: 0 }).nz).toBeLessThan(-0.9);
    const edge = viewOf({ alpha: HALF, phi: HALF, rho: 0 });
    expect(Math.abs(edge.nz)).toBeLessThan(1e-6);
    expect(Math.abs(edge.a)).toBeLessThan(1e-6);
  });
  it("flat, it is a thin ellipse seen from a little above, face up", () => {
    const v = viewOf({ alpha: 0, phi: 0, rho: 0 });
    expect(v.nz).toBeGreaterThan(0.1);
    expect(v.nz).toBeLessThan(0.4);
    expect(Math.abs(v.d)).toBeLessThan(0.4);
    expect(Math.abs(v.a)).toBeCloseTo(1);
  });
});

describe("shield motion", () => {
  it("rests until struck, and a second strike in mid-spin does nothing", () => {
    const s = createShield();
    expect(stepShield(s, 1 / 60)).toBe(false);
    expect(strike(s)).toBe(true);
    expect(strike(s)).toBe(false);
    expect(stepShield(s, 1 / 60)).toBe(true);
  });
  it("spins on its edge, then rings down: the wobble quickens as it sinks, and it stops flat", () => {
    const s = createShield();
    strike(s);
    let turns = 0;
    let t = 0;
    const rates: number[] = [];
    let lastAlpha = HALF;
    while (stepShield(s, 1 / 120) && t < 12) {
      t += 1 / 120;
      if (s.phase === "spin") turns = s.phi / (Math.PI * 2);
      if (s.phase === "ring") {
        if (s.t > 0.35) expect(s.alpha).toBeLessThanOrEqual(lastAlpha + 1e-9);
        lastAlpha = s.alpha;
        rates.push(s.omega);
      }
    }
    expect(turns).toBeGreaterThan(2.5);
    expect(t).toBeGreaterThan(2.5);
    expect(t).toBeLessThan(5);
    expect(s.phase).toBe("flat");
    expect(s.alpha).toBe(0);
    // Faster at the end than at the start, and never beyond what a screen can show.
    expect(rates[rates.length - 2]).toBeGreaterThan(rates[10] * 2);
    expect(Math.max(...rates)).toBeLessThanOrEqual(34);
  });
  it("kicked from flat it stands up, turns, and falls back to its lean facing the viewer", () => {
    const s = flatShield();
    expect(strike(s)).toBe(true);
    let t = 0;
    let highest = 0;
    while (stepShield(s, 1 / 120) && t < 12) {
      t += 1 / 120;
      highest = Math.max(highest, s.lift);
    }
    expect(highest).toBeGreaterThan(0.3);
    expect(t).toBeLessThan(5);
    expect(s.phase).toBe("lean");
    expect(s.alpha).toBeCloseTo(LEAN);
    expect(s.phi).toBe(0);
    expect(viewOf(shownPose(s)).nz).toBeGreaterThan(0.8);
  });
  it("a nudge rocks it and it comes back to rest; it never leans back through its rest", () => {
    const s = createShield();
    nudge(s, 1.2);
    let t = 0;
    let least = 0;
    while (stepShield(s, 1 / 60) && t < 10) {
      t += 1 / 60;
      least = Math.min(least, s.rock);
    }
    expect(t).toBeGreaterThan(0.3);
    expect(t).toBeLessThan(6);
    expect(least).toBeGreaterThanOrEqual(-0.021);
    expect(shownPose(s).alpha).toBeCloseTo(LEAN);
  });
});
