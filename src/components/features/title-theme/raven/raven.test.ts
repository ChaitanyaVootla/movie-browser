import { describe, expect, it } from "vitest";
import { flightDuration, flightFrame, planFlight } from "./flight";
import { aimHead, createHead, lookAt, projectHead, stepHead, YAW_MAX, YAW_MIN } from "./head";
import { fallbackPerches, nearestPerch, perchesFromTops, ravenUnit } from "./layout";
import { parseRavenParams, RAVEN_DEFAULTS } from "./params";

describe("raven params", () => {
  it("defaults, clamps and never throws", () => {
    expect(parseRavenParams(undefined)).toEqual(RAVEN_DEFAULTS);
    expect(parseRavenParams({ size: 9, perch: -3, restless: "x" })).toEqual({ size: 1.5, perch: 0, restless: 1 });
  });
});

describe("raven head", () => {
  it("looks forward at a far point ahead, at the viewer when it is level with the head, back when behind", () => {
    expect(lookAt(50, 0).yaw).toBeLessThan(0.1);
    expect(lookAt(0, 0).yaw).toBeCloseTo(Math.PI / 2, 5);
    expect(lookAt(-50, 0).yaw).toBeGreaterThan(2.5);
    expect(lookAt(-500, 0).yaw).toBeLessThanOrEqual(YAW_MAX);
    expect(lookAt(500, 0).yaw).toBeGreaterThanOrEqual(YAW_MIN);
    expect(lookAt(1, -3).pitch).toBeGreaterThan(0.3);
    expect(lookAt(1, 3).pitch).toBeLessThan(-0.3);
  });

  it("projects the bill forward in profile and toward the viewer face on", () => {
    const profile = projectHead({ yaw: 0, pitch: 0, tilt: 0 }, 0, 0, 1);
    expect(profile.x).toBeCloseTo(1, 5);
    expect(profile.z).toBeCloseTo(0, 5);
    const front = projectHead({ yaw: Math.PI / 2, pitch: 0, tilt: 0 }, 0, 0, 1);
    expect(front.x).toBeCloseTo(0, 5);
    expect(front.z).toBeCloseTo(1, 5);
    // The near eye faces the viewer in profile; the third eye is on the midline.
    expect(projectHead({ yaw: 0, pitch: 0, tilt: 0 }, 0.84, 0.16, 0.4).z).toBeGreaterThan(0.5);
    expect(projectHead({ yaw: 0, pitch: 0, tilt: 0 }, 0, 0.76, 0.56).z).toBeCloseTo(0, 5);
  });

  it("moves in quick jumps with holds: ignores small changes, waits out the hold, arrives exactly", () => {
    const h = createHead({ yaw: 0.5, pitch: 0, tilt: 0 }, 0);
    expect(aimHead(h, { yaw: 0.55, pitch: 0, tilt: 0 }, 10, 0.5)).toBe(false);
    expect(aimHead(h, { yaw: 1.5, pitch: 0.2, tilt: 0 }, 10, 0.5)).toBe(true);
    const length = h.t1 - h.t0;
    expect(length).toBeGreaterThan(250);
    expect(length).toBeLessThan(600);
    expect(stepHead(h, h.t0 + length / 2)).toBe(true);
    expect(h.pose.yaw).toBeGreaterThan(0.5);
    expect(h.pose.yaw).toBeLessThan(1.5);
    // Mid-turn and during the hold a new target does not interrupt.
    expect(aimHead(h, { yaw: 0, pitch: 0, tilt: 0 }, h.t0 + length / 2, 0.5)).toBe(false);
    expect(stepHead(h, h.t1 + 1)).toBe(false);
    expect(h.pose).toEqual({ yaw: 1.5, pitch: 0.2, tilt: 0 });
    expect(aimHead(h, { yaw: 0, pitch: 0, tilt: 0 }, h.t1 + 800, 0.5)).toBe(false);
    expect(aimHead(h, { yaw: 0, pitch: 0, tilt: 0 }, h.holdUntil + 1, 0.5)).toBe(true);
  });
});

describe("raven flight", () => {
  const from = { x: 100, y: 300 };
  const to = { x: 420, y: 330 };
  const plan = planFlight(from, to, 60, 120, 1000, 0.5);
  const total = flightDuration(plan);

  it("starts on one perch and ends on the other, facing the way it goes", () => {
    expect(plan.dir).toBe(1);
    expect(planFlight(to, from, 60, 120, 0).dir).toBe(-1);
    const first = flightFrame(plan, 1000);
    expect(first.phase).toBe("crouch");
    expect([first.x, first.y]).toEqual([100, 300]);
    const last = flightFrame(plan, 1000 + total + 1);
    expect(last.phase).toBe("done");
    expect([last.x, last.y]).toEqual([420, 330]);
    expect(last.pose.wing).toBeCloseTo(0, 5);
    expect(last.pose.bodyAngle).toBeCloseTo(0.44, 5);
    expect(last.pose.crouch).toBeLessThan(0.02);
  });

  it("the legs start it: a crouch with the feet still on the perch, wings coming up", () => {
    const f = flightFrame(plan, 1000 + plan.crouchMs * 0.9);
    expect(f.pose.crouch).toBeGreaterThan(0.6);
    expect(f.y).toBe(300);
    expect(f.pose.wing).toBeGreaterThan(0.1);
    expect(f.pose.legs).toBe(0);
  });

  it("flies one smooth arc above both perches, with no jump between frames", () => {
    let prev = flightFrame(plan, 1000);
    let top = Infinity;
    for (let t = 1000; t <= 1000 + total; t += 8) {
      const f = flightFrame(plan, t);
      expect(Number.isFinite(f.x) && Number.isFinite(f.y)).toBe(true);
      expect(Math.hypot(f.x - prev.x, f.y - prev.y)).toBeLessThan(14);
      expect(f.pose.wing).toBeGreaterThanOrEqual(0);
      expect(f.pose.wing).toBeLessThanOrEqual(1.0001);
      top = Math.min(top, f.y);
      prev = f;
    }
    expect(top).toBeLessThan(260);
    expect(top).toBeGreaterThan(100);
  });

  it("lands with a flare: upright, tail fanned, feet out, then folds its wings", () => {
    const flare = flightFrame(plan, 1000 + plan.crouchMs + plan.airMs * 0.95);
    expect(flare.pose.bodyAngle).toBeGreaterThan(0.8);
    expect(flare.pose.tailFan).toBeGreaterThan(0.8);
    expect(flare.pose.legs).toBeLessThan(0);
    const mid = flightFrame(plan, 1000 + plan.crouchMs + plan.airMs * 0.4);
    expect(mid.pose.legs).toBeGreaterThan(0.9);
    expect(mid.pose.bodyAngle).toBeLessThan(0.5);
    const settle = flightFrame(plan, 1000 + plan.crouchMs + plan.airMs + plan.settleMs * 0.8);
    expect(settle.phase).toBe("settle");
    expect(settle.pose.wing).toBeLessThan(0.05);
  });

  it("keeps a low arc when there is no room above", () => {
    const low = planFlight({ x: 100, y: 150 }, { x: 400, y: 150 }, 60, 140, 0);
    expect(low.c1.y).toBeGreaterThan(150 - 60 * 0.7 * 1.45 - 1);
  });
});

describe("raven layout", () => {
  it("is about an eighth of a desktop hero and 40-48px on a phone", () => {
    expect(ravenUnit(540, false, 1)).toBe(70);
    expect(ravenUnit(2000, false, 1)).toBe(74);
    expect(ravenUnit(420, true, 1)).toBe(42);
    expect(ravenUnit(540, false, 1.5)).toBe(105);
  });

  it("perches on level letter tops, not on points or at the foot of a tall letter", () => {
    const tops = new Float32Array(400).fill(Infinity);
    for (let x = 20; x < 70; x++) tops[x] = 10; // a flat top
    for (let x = 100; x < 140; x++) tops[x] = 10 + Math.abs(x - 120) * 3; // a point (an A)
    for (let x = 180; x < 200; x++) tops[x] = 5; // a tall stem...
    for (let x = 200; x < 260; x++) tops[x] = 70; // ...with a low bar at its foot
    for (let x = 300; x < 390; x++) tops[x] = 40; // a long low bar on its own
    const ink = { left: 50, top: 100, width: 400, height: 150 };
    const perches = perchesFromTops(tops, ink, 60);
    const xs = perches.map((p) => Math.round(p.x - 50));
    expect(xs.some((x) => x > 25 && x < 65)).toBe(true);
    expect(xs.some((x) => x >= 100 && x < 140)).toBe(false);
    expect(xs.some((x) => x >= 200 && x < 236)).toBe(false);
    expect(xs.filter((x) => x >= 300 && x < 390).length).toBeGreaterThanOrEqual(1);
    for (const p of perches) expect(p.y).toBeGreaterThanOrEqual(100);
    for (let i = 1; i < perches.length; i++) expect(perches[i].x - perches[i - 1].x).toBeGreaterThanOrEqual(54);
    expect(perchesFromTops(new Float32Array(2), ink, 60)).toEqual([]);
  });

  it("falls back to the top of the box, and finds the nearest perch", () => {
    const f = fallbackPerches({ left: 0, top: 50, width: 400, height: 100 }, 60);
    expect(f.length).toBeGreaterThanOrEqual(2);
    expect(f.every((p) => p.y === 51)).toBe(true);
    expect(nearestPerch(f, 10)).toBe(0);
    expect(nearestPerch(f, 10, f[0], 30)).toBe(1);
    expect(nearestPerch([], 10)).toBe(-1);
  });
});
