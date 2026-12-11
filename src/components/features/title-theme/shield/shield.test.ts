import { describe, expect, it } from "vitest";
import { STACK, STAND } from "./crates";
import { shieldRadius, shieldScene } from "./layout";
import { SHIELD_DEFAULTS, parseShieldParams } from "./params";
import { LEAN, viewOf } from "./pose";
import { FLY_TIME, HOLD_Y, REST_PHI, createShield, loopAngle, loopPoint, nudge, shownPose, stepShield, strike, type Throw } from "./throw";

const HALF = Math.PI / 2;
const ledge = { ink: { left: 48, top: 245, width: 500, height: 90 }, tops: null, settled: true, width: 1425, height: 540, phone: false };
const TO: Throw = { x: 8, y: 3, bulge: 0.55 };

describe("shield params + layout", () => {
  it("defaults, clamps, never throws", () => {
    expect(parseShieldParams(undefined)).toEqual(SHIELD_DEFAULTS);
    expect(parseShieldParams({ size: 3, gap: -1, reach: "0.7" })).toMatchObject({ size: 1.5, gap: 0, reach: 0.7 });
  });
  it("is plainly visible and fits between the navbar and the ground", () => {
    expect(shieldRadius(540, false, 1, 1e6) * 2).toBeGreaterThanOrEqual(540 * 0.2);
    expect(shieldRadius(408, true, 1, 1e6) * 2).toBeGreaterThanOrEqual(64);
    expect(shieldRadius(540, false, 1, 150) * (STAND.y + 2)).toBeLessThanOrEqual(150);
  });
  it("desktop: the crates stand beside the logo on its bottom line, the shield on the lower crate, clear of the letters", () => {
    const s = shieldScene(ledge, SHIELD_DEFAULTS);
    expect(s.ground).toBe(245 + 90);
    expect(s.left).toBeGreaterThan(48 + 500 + 20);
    expect(s.left + STACK.w * s.R).toBeLessThan(1425 * 0.6);
    expect(s.x).toBeCloseTo(s.left + STAND.x * s.R);
    expect(s.y).toBeLessThan(s.ground - s.R * 0.9);
    expect(s.y - 2 * s.R).toBeGreaterThanOrEqual(64);
    // The throw reaches far to the right and low in the picture.
    expect(s.x + s.to.x * s.R).toBeCloseTo(1425 * 0.84);
    expect(s.y + s.to.y * s.R).toBeGreaterThan(540 * 0.75);
  });
  it("phone: the crates stand on the letters at the logo's left end", () => {
    const s = shieldScene({ ...ledge, phone: true, width: 390, height: 408, ink: { left: 62, top: 186, width: 268, height: 46 } }, SHIELD_DEFAULTS);
    expect(s.left).toBeCloseTo(60);
    expect(s.ground).toBeLessThan(186 + 8);
    expect(s.y - 2 * s.R).toBeGreaterThanOrEqual(6);
    expect(s.x + s.R).toBeLessThan(390 * 0.5);
  });
});

describe("shield view", () => {
  it("leaning, it faces the viewer upright: a slightly squashed disc standing on its rim", () => {
    const v = viewOf({ alpha: LEAN, phi: 0, rho: 0 });
    expect(v.nz).toBeGreaterThan(0.8);
    expect(v.a).toBeCloseTo(1);
    expect(v.d).toBeGreaterThan(0.8);
    expect(v.d).toBeLessThan(1);
    expect(v.cy).toBeLessThan(-0.8);
  });
  it("turned half round on its edge it shows its back, edge on in between", () => {
    expect(viewOf({ alpha: HALF, phi: Math.PI, rho: 0 }).nz).toBeLessThan(-0.9);
    expect(Math.abs(viewOf({ alpha: HALF, phi: HALF, rho: 0 }).nz)).toBeLessThan(1e-6);
  });
});

describe("shield throw", () => {
  it("the loop leaves and returns to the hold point, reaching the far point half-way, slowest there", () => {
    expect(loopAngle(0)).toBe(0);
    expect(loopAngle(1)).toBeCloseTo(Math.PI * 2);
    expect(loopAngle(0.5)).toBeCloseTo(Math.PI);
    expect(loopAngle(0.1) - loopAngle(0)).toBeGreaterThan((loopAngle(0.55) - loopAngle(0.45)) * 2);
    const far = loopPoint(Math.PI, TO);
    expect(far.x).toBeCloseTo(TO.x);
    expect(far.y).toBeCloseTo(TO.y - HOLD_Y);
    expect(loopPoint(0, TO)).toEqual({ x: 0, y: 0 });
    // Out along one side of the line, back along the other.
    expect(loopPoint(HALF, TO).y).toBeGreaterThan(loopPoint(3 * HALF, TO).y);
  });
  it("rests until struck; a second click in mid-throw does nothing", () => {
    const s = createShield();
    expect(stepShield(s, 1 / 60, TO)).toBe(false);
    expect(strike(s)).toBe(true);
    expect(strike(s)).toBe(false);
    expect(stepShield(s, 1 / 60, TO)).toBe(true);
  });
  it("is lifted, held, thrown out and back without a jump, and set down on its lean", () => {
    const s = createShield();
    strike(s);
    let t = 0;
    let farthest = 0;
    let smallest = 1;
    let flattest = HALF;
    let last = { x: s.ox, y: s.oy, a: s.alpha };
    let flew = 0;
    const seen = new Set<string>();
    while (stepShield(s, 1 / 120, TO) && t < 12) {
      t += 1 / 120;
      seen.add(s.phase);
      // No teleporting: under 0.2 radii and 0.08 rad a frame.
      expect(Math.hypot(s.ox - last.x, s.oy - last.y)).toBeLessThan(0.2);
      expect(Math.abs(s.alpha - last.a)).toBeLessThan(0.08);
      last = { x: s.ox, y: s.oy, a: s.alpha };
      if (s.phase === "fly") {
        flew += 1 / 120;
        farthest = Math.max(farthest, s.ox);
        smallest = Math.min(smallest, s.scale);
        flattest = Math.min(flattest, s.alpha);
      }
    }
    expect([...seen]).toEqual(["lift", "hold", "fly", "catch", "rest"]);
    expect(flew).toBeCloseTo(FLY_TIME, 1);
    expect(farthest).toBeGreaterThan(TO.x * 0.97);
    expect(smallest).toBeLessThan(0.6);
    expect(flattest).toBeLessThan(0.8);
    expect(t).toBeGreaterThan(3);
    expect(t).toBeLessThan(6);
    expect(s).toMatchObject({ phase: "rest", ox: 0, oy: 0, scale: 1, rho: 0 });
    expect(shownPose(s).alpha).toBeCloseTo(LEAN);
    expect(shownPose(s).phi).toBeCloseTo(REST_PHI);
    expect(viewOf(shownPose(s)).nz).toBeGreaterThan(0.8);
  });
  it("a nudge rocks it and it comes back to rest; it never leans back through the crate", () => {
    const s = createShield();
    nudge(s, 1.2);
    let t = 0;
    let least = 0;
    while (stepShield(s, 1 / 60, TO) && t < 10) {
      t += 1 / 60;
      least = Math.min(least, s.rock);
    }
    expect(t).toBeGreaterThan(0.3);
    expect(t).toBeLessThan(6);
    expect(least).toBeGreaterThanOrEqual(-0.021);
  });
});
