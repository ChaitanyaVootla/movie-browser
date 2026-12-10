import { describe, expect, it } from "vitest";
import {
  bladeNearness,
  coreExtension,
  createRng,
  GLOW_MAX_GAP_PX,
  createSaber,
  IGNITE_MS,
  isDark,
  isSteady,
  litSaber,
  RETRACT_MS,
  saberPose,
  stepSaber,
  swish,
  toggle,
  TOGGLE_GAP_MS,
  TRAIL_MS,
  type SaberState,
} from "./motion";

const DT = 1 / 60;

function run(s: SaberState, from: number, to: number, prox = 0, scroll = 1): number {
  let t = from;
  for (; t < to; t += DT * 1000) stepSaber(s, DT, t, prox, scroll);
  return t;
}

describe("ignition", () => {
  it("is dark for the delay, then grows out of the hilt in about a third of a second", () => {
    const s = createSaber(0, 1.5, createRng(1));
    run(s, 0, 1490);
    expect(s.phase).toBe("off");
    expect(saberPose(s, 1490).ext).toBe(0);
    const t = run(s, 1490, 1510);
    expect(s.phase).toBe("igniting");
    const start = s.phaseAt;
    // Eased out: fast first, settling; half-way in length well before half the time.
    expect(coreExtension(s, start + IGNITE_MS * 0.25)).toBeGreaterThan(0.5);
    expect(coreExtension(s, start + IGNITE_MS * 0.5)).toBeLessThan(1);
    expect(coreExtension(s, start + IGNITE_MS)).toBeCloseTo(1, 5);
    // The glow comes a beat after the core, but its front stays within a short gap of the tip.
    s.len = 485;
    for (let ms = 0; ms <= IGNITE_MS; ms += 10) {
      const p = saberPose(s, start + ms);
      if (p.ext > 0.02) {
        expect(p.glowExt).toBeLessThanOrEqual(p.ext);
        expect((p.ext - p.glowExt) * 485).toBeLessThanOrEqual(GLOW_MAX_GAP_PX + 0.5);
      }
    }
    const early = saberPose(s, start + 20);
    expect(early.glowExt).toBeLessThan(early.ext);
    run(s, t, start + 600);
    expect(s.phase).toBe("on");
  });

  it("is never perfectly still once lit: the core flickers 3-5% and the glow breathes", () => {
    const s = litSaber(0, createRng(2));
    const cores: number[] = [];
    const glows: number[] = [];
    let t = 0;
    for (let i = 0; i < 240; i++, t += DT * 1000) {
      stepSaber(s, DT, t, 0, 1);
      const p = saberPose(s, t);
      cores.push(p.core);
      glows.push(p.glow);
    }
    const spread = (a: number[]) => Math.max(...a) - Math.min(...a);
    expect(spread(cores)).toBeGreaterThan(0.015);
    expect(Math.min(...cores)).toBeGreaterThan(0.93);
    expect(spread(glows)).toBeGreaterThan(0.02);
    // Frame to frame it changes a little, never a jump.
    for (let i = 1; i < cores.length; i++) expect(Math.abs(cores[i] - cores[i - 1])).toBeLessThan(0.03);
  });
});

describe("toggle", () => {
  it("retracts tip first in 0.3 s, stays dark, and ignites again on the next click", () => {
    const s = litSaber(0, createRng(3));
    expect(toggle(s, 1000)).toBe(true);
    expect(s.phase).toBe("retracting");
    // Eased in: slow to start, fast into the hilt.
    expect(coreExtension(s, 1000 + RETRACT_MS * 0.5)).toBeGreaterThan(0.8);
    expect(coreExtension(s, 1000 + RETRACT_MS)).toBeCloseTo(0, 5);
    run(s, 1000, 2000);
    expect(s.phase).toBe("off");
    expect(isDark(s)).toBe(true);
    run(s, 2000, 9000);
    expect(s.phase).toBe("off"); // it does not come back by itself
    expect(toggle(s, 9000)).toBe(true);
    expect(s.phase).toBe("igniting");
  });

  it("ignores a second click too soon after the first", () => {
    const s = litSaber(0, createRng(4));
    expect(toggle(s, 1000)).toBe(true);
    expect(toggle(s, 1000 + TOGGLE_GAP_MS - 10)).toBe(false);
    expect(s.phase).toBe("retracting");
  });

  it("turns back from part-way without a jump", () => {
    const s = litSaber(0, createRng(5));
    toggle(s, 1000);
    const at = 1000 + TOGGLE_GAP_MS;
    const e = coreExtension(s, 1000 + RETRACT_MS * 0.6);
    expect(e).toBeGreaterThan(0);
    // Mid-retract, a click (allowed: the gap has passed) ignites from where the blade is.
    s.phaseAt = at - RETRACT_MS * 0.6;
    const before = coreExtension(s, at);
    expect(toggle(s, at)).toBe(true);
    expect(s.phase).toBe("igniting");
    expect(coreExtension(s, at)).toBeCloseTo(before, 3);
    expect(coreExtension(s, at + 50)).toBeGreaterThan(before);
  });
});

describe("pointer, scroll and the afterglow", () => {
  it("the pointer near the blade swells the glow and quickens the flicker", () => {
    const calm = litSaber(0, createRng(6));
    const near = litSaber(0, createRng(6));
    run(calm, 0, 1000, 0);
    run(near, 0, 1000, 1);
    expect(near.prox).toBeGreaterThan(0.9);
    expect(near.flickT - calm.flickT).toBeGreaterThan(0.5);
    expect(saberPose(near, 1000).glowW).toBeGreaterThan(saberPose(calm, 1000).glowW + 0.25);
  });

  it("with no room to swell, the pointer makes it brighter, never wider", () => {
    const calm = litSaber(0, createRng(6));
    const near = litSaber(0, createRng(6));
    calm.swellCap = 0;
    near.swellCap = 0;
    run(calm, 0, 1000, 0);
    run(near, 0, 1000, 1);
    const a = saberPose(calm, 1000);
    const b = saberPose(near, 1000);
    // Same breath (same seed, same clock), so the widths differ only by the hum's phase.
    expect(b.glowW - a.glowW).toBeLessThan(0.06);
    expect(b.glow - a.glow).toBeLessThan(0.05);
    expect(b.coreW).toBeGreaterThan(a.coreW + 0.25);
    expect(b.light).toBeGreaterThan(a.light);
    expect(b.groundLight).toBeCloseTo(a.groundLight, 1);
  });

  it("shortens with the scroll and is in by half the hero", () => {
    const s = litSaber(0, createRng(7));
    run(s, 0, 600, 0, 0.5);
    expect(saberPose(s, 600).ext).toBeCloseTo(0.5, 2);
    run(s, 600, 1200, 0, 0);
    expect(saberPose(s, 1200).ext).toBe(0);
    expect(saberPose(s, 1200).core).toBe(0);
  });

  it("a fast pass leaves a fan in the pointer's direction that is gone in 300 ms", () => {
    const s = litSaber(0, createRng(8));
    swish(s, 1000, 1, 2400, 0.5);
    const p = saberPose(s, 1060);
    expect(p.trail).not.toBeNull();
    expect(p.trail?.angle ?? 0).toBeGreaterThan(0);
    swish(s, 1100, -1, 2400, 0.5);
    expect((saberPose(s, 1160).trail?.angle ?? 0) < 0).toBe(true);
    run(s, 1100, 1100 + TRAIL_MS + 40);
    expect(s.trail).toBeNull();
  });

  it("no fan from a dark saber", () => {
    const s = createSaber(0, 5, createRng(9));
    swish(s, 100, 1, 3000, 0.5);
    expect(s.trail).toBeNull();
  });

  it("steady when lit and undisturbed (the loop can drop to a film's frame rate)", () => {
    const s = litSaber(0, createRng(10));
    run(s, 0, 500);
    expect(isSteady(s, 1)).toBe(true);
    swish(s, 500, 1, 2000, 0.4);
    expect(isSteady(s, 1)).toBe(false);
  });
});

describe("bladeNearness", () => {
  it("is 1 on the blade, 0 far away, and ignores the dark part past the lit length", () => {
    expect(bladeNearness(200, 100, 100, 100, 300, 150)).toBe(1);
    expect(bladeNearness(200, 400, 100, 100, 300, 150)).toBe(0);
    expect(bladeNearness(390, 100, 100, 100, 100, 150)).toBe(0);
    expect(bladeNearness(200, 100, 100, 100, 0, 150)).toBe(0);
  });
});
