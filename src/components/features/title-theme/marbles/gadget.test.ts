import { describe, expect, it } from "vitest";
import { COUNT, FLASH_FADE, FLASH_HOLD, arm, clockText, createGadget, flashAt, push, stepGadget } from "./countdown";
import { FRAME, detonators, onSphere } from "./gadget-paint";
import { FRAME_H, FRAME_HALF, gadgetRadius, gadgetScene } from "./layout";
import { GADGET_DEFAULTS, parseGadgetParams } from "./params";

const ledge = { ink: { left: 48, top: 322, width: 500, height: 38 }, tops: null, settled: true, width: 1425, height: 540, phone: false };

describe("gadget params + layout", () => {
  it("defaults, clamps, never throws", () => {
    expect(parseGadgetParams(undefined)).toEqual(GADGET_DEFAULTS);
    expect(parseGadgetParams({ size: 4, flash: -2, gap: "0.1" })).toMatchObject({ size: 1.5, flash: 0, gap: 0.1 });
  });
  it("is plainly visible and fits between the navbar and the ground", () => {
    expect(gadgetRadius(540, false, 1, 1e6) * 2).toBeGreaterThanOrEqual(540 * 0.2);
    expect(gadgetRadius(408, true, 1, 1e6) * 2).toBeGreaterThanOrEqual(64);
    expect(gadgetRadius(540, false, 1, 150) * FRAME_H).toBeLessThanOrEqual(150);
  });
  it("desktop: the frame stands beside the logo, its floor on the logo's bottom line, clear of the letters", () => {
    const s = gadgetScene(ledge, GADGET_DEFAULTS);
    expect(s.ground).toBe(360);
    expect(s.cy + FRAME.foot * s.R).toBeCloseTo(360);
    expect(s.cx - FRAME_HALF * s.R).toBeGreaterThan(548 + 20);
    expect(s.cx + FRAME_HALF * s.R).toBeLessThanOrEqual(1425 * 0.6 + 1);
    expect(s.cy + FRAME.top * s.R).toBeGreaterThanOrEqual(64);
  });
  it("phone: the frame stands on the letters at the logo's left end", () => {
    const s = gadgetScene({ ...ledge, phone: true, width: 390, height: 408, ink: { left: 62, top: 186, width: 268, height: 22 } }, GADGET_DEFAULTS);
    expect(s.cx - FRAME_HALF * s.R).toBeCloseTo(60);
    expect(s.ground).toBeLessThan(186 + 6);
    expect(s.cy + FRAME.top * s.R).toBeGreaterThanOrEqual(4);
  });
});

describe("gadget drawing geometry", () => {
  it("points are on the unit sphere, the pole tipped toward the viewer", () => {
    for (const [lon, lat] of [[0, 0], [1, 0.5], [-2, -1], [3, 1.4]]) {
      const p = onSphere(lon, lat);
      expect(Math.hypot(p.x, p.y, p.z)).toBeCloseTo(1);
    }
    expect(onSphere(0, Math.PI / 2).z).toBeGreaterThan(0.1);
    expect(onSphere(0, Math.PI / 2).y).toBeLessThan(-0.9);
  });
  it("detonators cover the sphere evenly: about half face the viewer", () => {
    const d = detonators();
    const front = d.filter((p) => p.z > 0.08).length;
    expect(d).toHaveLength(46);
    expect(front).toBeGreaterThan(16);
    expect(front).toBeLessThan(30);
  });
});

describe("gadget countdown", () => {
  it("shows the count at rest and does nothing until armed; a second click changes nothing", () => {
    const g = createGadget();
    expect(clockText(g.shown)).toBe("00:05");
    expect(stepGadget(g, 1 / 60)).toBe(false);
    expect(arm(g)).toBe(true);
    expect(arm(g)).toBe(false);
  });
  it("counts down a second at a time, the lamp blinking on each, then flashes at zero", () => {
    const g = createGadget();
    arm(g);
    const seen: number[] = [];
    let blinks = 0;
    let lastLamp = 0;
    let t = 0;
    while (g.phase === "counting" && t < 20) {
      stepGadget(g, 1 / 60);
      t += 1 / 60;
      if (seen[seen.length - 1] !== g.shown) seen.push(g.shown);
      if (g.lamp > lastLamp + 0.5) blinks++;
      lastLamp = g.lamp;
    }
    expect(seen).toEqual([5, 4, 3, 2, 1, 0]);
    expect(t).toBeCloseTo(COUNT, 1);
    // One when it is armed, one on every second after, the last at zero.
    expect(blinks).toBe(COUNT + 1);
    expect(g.phase).toBe("flash");
    expect(g.flash).toBe(1);
    expect(clockText(g.shown)).toBe("00:00");
  });
  it("the flash holds white, then only ever fades, and everything comes back to rest with the clock reset", () => {
    expect(flashAt(0)).toBe(1);
    expect(flashAt(FLASH_HOLD)).toBe(1);
    expect(flashAt(FLASH_HOLD + FLASH_FADE)).toBe(0);
    let last = 1;
    for (let t = 0; t <= FLASH_HOLD + FLASH_FADE; t += 0.05) {
      expect(flashAt(t)).toBeLessThanOrEqual(last + 1e-9);
      last = flashAt(t);
    }
    // Half gone within the first sixth of the fade: a flash, not a slow dissolve.
    expect(flashAt(FLASH_HOLD + FLASH_FADE / 4)).toBeLessThan(0.5);
    const g = createGadget();
    arm(g);
    let t = 0;
    while (stepGadget(g, 1 / 60) && t < 40) t += 1 / 60;
    expect(t).toBeGreaterThan(COUNT + FLASH_HOLD + FLASH_FADE - 0.1);
    expect(t).toBeLessThan(COUNT + FLASH_HOLD + FLASH_FADE + 8);
    expect(g).toMatchObject({ phase: "idle", flash: 0, shown: COUNT, swing: 0 });
  });
  it("wind sways the sphere a little and it comes back to rest", () => {
    const g = createGadget();
    push(g, 0.3);
    let t = 0;
    let far = 0;
    while (stepGadget(g, 1 / 60) && t < 30) {
      t += 1 / 60;
      far = Math.max(far, Math.abs(g.swing));
    }
    expect(far).toBeGreaterThan(0.01);
    expect(far).toBeLessThanOrEqual(0.05);
    expect(t).toBeLessThan(12);
  });
});
