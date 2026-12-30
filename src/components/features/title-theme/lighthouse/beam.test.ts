import { describe, expect, it } from "vitest";
import { advance, aimAt, away, beamAt, blackAt, createLamp, fail, FAIL, flashAt, powerAt, stepLamp, turnTo, visible, type Lamp, type Vec3 } from "./beam";
import { LIGHTHOUSE_DEFAULTS, parseLighthouseParams } from "./params";
import { placeLighthouse } from "./run-lighthouse";

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const run = (l: Lamp, seconds: number, aim: Vec3 | null = null) => {
  let seen = true;
  for (let t = 0; t < seconds; t += 1 / 60) seen = stepLamp(l, 1 / 60, 11, aim);
  return seen;
};
const ledge = (o: object) => ({ width: 1440, height: 540, phone: false, tops: null, ink: { left: 55, top: 145, width: 480, height: 170 }, ...o }) as unknown as Parameters<typeof placeLighthouse>[0];

describe("the lighthouse's lamp", () => {
  it("passes overhead when it comes towards us, and hides behind the tower", () => {
    expect(beamAt(Math.PI / 2)[1]).toBeLessThan(beamAt(0)[1]);
    expect(visible(beamAt(Math.PI))).toBeGreaterThan(0.9);
    expect(visible(beamAt((3 * Math.PI) / 2))).toBe(0);
  });
  it("sleeps while the beam is away and knows when it returns", () => {
    const l = createLamp(4.4);
    const s = away(l, 11);
    expect(s).toBeGreaterThan(0.5);
    expect(s).toBeLessThan(6);
    advance(l, s, 11);
    expect(visible(l.dir)).toBeGreaterThan(0);
  });
  it("turns to a pointer, smoothly, and goes on from there", () => {
    const l = createLamp(0);
    const aim = aimAt(-300, 40);
    let step = 0;
    for (let i = 0; i < 180; i++) {
      const before = l.dir;
      stepLamp(l, 1 / 60, 11, aim);
      step = Math.max(step, Math.acos(Math.min(1, dot(before, l.dir))));
    }
    expect(dot(l.dir, aim)).toBeGreaterThan(0.99);
    expect(step).toBeLessThan(0.06);
    run(l, 0.5);
    expect(dot(l.dir, aim)).toBeGreaterThan(0.7);
  });
  it("turns between opposite directions without breaking", () => {
    const d = turnTo([1, 0, 0], [-1, 0, 0], 0.2);
    expect(Math.hypot(...d)).toBeCloseTo(1, 5);
    expect(d[0]).toBeLessThan(1);
  });
  it("fails once, goes black, strikes, and burns again", () => {
    const l = createLamp(1);
    expect(fail(l)).toBe(true);
    expect(fail(l)).toBe(false);
    run(l, 0.8);
    expect(l.power).toBe(0);
    expect([1.16, 1.55].map((t) => powerAt(t) > 0.3)).toEqual([true, true]);
    expect(blackAt(l)).toBeGreaterThan(0.6);
    expect(powerAt(1.4)).toBe(0);
    run(l, FAIL);
    expect([l.failed, l.power, blackAt(l)]).toEqual([null, 1, 0]);
  });
  it("never flashes more than three times in a second", () => {
    const rises: number[] = [];
    for (let t = 0.005; t < FAIL; t += 0.005) if (powerAt(t) - powerAt(t - 0.005) > 0.05 && t - (rises.at(-1) ?? -1) > 0.1) rises.push(t);
    for (const t of rises) expect(rises.filter((r) => r >= t && r < t + 1).length).toBeLessThanOrEqual(3);
    expect(rises.length).toBeGreaterThan(1);
  });
  it("lightning dies away", () => {
    expect(flashAt(0.15)).toBeCloseTo(1, 1);
    expect(flashAt(0.88)).toBeLessThan(0.05);
    expect(flashAt(99)).toBe(0);
  });
  it("stands right of the title at half the hero, and left of it on a phone, its beam short of the face", () => {
    const s = placeLighthouse(ledge({}), 1, 0.55);
    expect(s.x - (s.h / 2.32) * 0.7).toBeGreaterThan(535);
    expect(s.h / 540).toBeGreaterThan(0.4);
    expect(s.right).toBeCloseTo(792, 3);
    const p = placeLighthouse(ledge({ width: 390, height: 467, phone: true, ink: { left: 90, top: 187, width: 200, height: 75 } }), 1, 0.55);
    expect(p.x).toBeLessThan(90);
    expect(p.right).toBeLessThan(140);
  });
  it("clamps its params", () => {
    expect(parseLighthouseParams(undefined)).toEqual(LIGHTHOUSE_DEFAULTS);
    expect(parseLighthouseParams({ turn: 1 }).turn).toBe(6);
  });
});
