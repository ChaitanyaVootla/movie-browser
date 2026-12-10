import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { amplitudeOf, atRest, createSwing, dropAlpha, nudge, rateForAmplitude, release, spill, stepDrops, stepSwing } from "./swing";

const traits = { period: 2.5, zeta: 0.04 };
const run = (s: ReturnType<typeof createSwing>, seconds: number, each?: () => void) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    stepSwing(s, 1 / 60, traits);
    each?.();
  }
};

describe("the can's swing", () => {
  it("a release from rest carries it to the asked amplitude, and no further", () => {
    const s = createSwing();
    release(s, 0.5, traits.period, 1);
    let peak = 0;
    run(s, 2, () => (peak = Math.max(peak, Math.abs(s.theta))));
    expect(peak).toBeGreaterThan(0.44);
    expect(peak).toBeLessThanOrEqual(0.5 + 1e-3);
  });
  it("a release mid-swing goes the way it was moving and never slows a bigger swing", () => {
    const s = createSwing();
    s.omega = -0.3;
    release(s, 0.4, traits.period, 1);
    expect(s.omega).toBeLessThan(-0.3);
    const big = createSwing();
    release(big, 0.6, traits.period, 1);
    const before = big.omega;
    release(big, 0.3, traits.period, -1);
    expect(big.omega).toBe(before);
  });
  it("is smooth: no step changes the angle by more than its rate allows", () => {
    const s = createSwing();
    release(s, 0.5, traits.period, 1);
    let last = s.theta;
    let worst = 0;
    run(s, 6, () => {
      worst = Math.max(worst, Math.abs(s.theta - last));
      last = s.theta;
    });
    expect(worst).toBeLessThan(rateForAmplitude(0.5, traits.period) / 60 + 1e-3);
  });
  it("the can lags on its handle, a little, and both die away to rest", () => {
    const s = createSwing();
    release(s, 0.5, traits.period, 1);
    let lag = 0;
    run(s, 3, () => (lag = Math.max(lag, Math.abs(s.phi))));
    expect(lag).toBeGreaterThan(0.02);
    expect(lag).toBeLessThan(0.3);
    const a3 = amplitudeOf(s, traits.period);
    run(s, 10);
    expect(amplitudeOf(s, traits.period)).toBeLessThan(a3 * 0.5);
    for (let t = 0; t < 240 && !atRest(s); t += 1 / 60) stepSwing(s, 1 / 60, { period: 2.5, zeta: 0.16 });
    expect(atRest(s)).toBe(true);
  });
  it("a nudge is capped so it stays a sway", () => {
    const s = createSwing();
    nudge(s, 99, 0.2);
    expect(s.omega).toBe(0.2);
  });
  it("spilt paint flies on the way the can was going, falls, and is gone within a second and a bit", () => {
    const drops = spill(createRng(1), 7, 100, 100, 1, 100);
    expect(drops).toHaveLength(7);
    expect(drops.every((d) => d.vx > 0 && d.vy < 0)).toBe(true);
    let alive = 7;
    let t = 0;
    for (; t < 3 && alive; t += 1 / 60) alive = stepDrops(drops, 1 / 60, 1500);
    expect(alive).toBe(0);
    expect(t).toBeLessThan(1.5);
    expect(drops.every((d) => d.x > 100 - 20 && dropAlpha(d) === 0)).toBe(true);
  });
});
