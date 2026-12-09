import { describe, expect, it } from "vitest";
import { homesFor, rng, shares, zonesFor, type Box, type HeroBoxes } from "./layout";
import { EYWA_DEFAULTS, defaultTintForScope, parseEywaParams, phoneCount } from "./params";
import { RIB_NODES, contraction, createWisp, settleWisp, stepWisp, type WispStyle } from "./wisp";

describe("parseEywaParams", () => {
  it("defaults when nothing is authored", () => {
    expect(parseEywaParams(undefined)).toEqual(EYWA_DEFAULTS);
    expect(parseEywaParams({})).toEqual({ count: 9, tint: "forest", drift: 1, size: 1 });
  });
  it("sea tint drifts slower by default, but an authored drift wins", () => {
    expect(parseEywaParams({ tint: "sea" })).toMatchObject({ tint: "sea", drift: 0.65 });
    expect(parseEywaParams({ tint: " SEA ", drift: 1.2 })).toMatchObject({ tint: "sea", drift: 1.2 });
    expect(parseEywaParams({}, "sea")).toMatchObject({ tint: "sea", drift: 0.65 });
  });
  it("clamps, rounds and ignores junk without throwing", () => {
    expect(parseEywaParams({ count: 99, drift: -4, size: "2" })).toEqual({
      count: 14,
      tint: "forest",
      drift: 0.3,
      size: 1.5,
    });
    expect(parseEywaParams({ count: "6.6", tint: "purple", drift: "fast", size: "" })).toEqual({
      count: 7,
      tint: "forest",
      drift: 1,
      size: 1,
    });
    expect(parseEywaParams({ count: Number.NaN, tint: 3 })).toMatchObject({ count: 9, tint: "forest" });
  });
  it("authored tint beats the per-title default", () => {
    expect(parseEywaParams({ tint: "forest" }, "sea").tint).toBe("forest");
  });
  it("Way of Water defaults to the sea tint, everything else to forest", () => {
    expect(defaultTintForScope("movie-76600")).toBe("sea");
    expect(defaultTintForScope("movie-19995")).toBe("forest");
    expect(defaultTintForScope(null)).toBe("forest");
  });
  it("phones get about 70%, never fewer than 3", () => {
    expect(phoneCount(9)).toBe(6);
    expect(phoneCount(3)).toBe(3);
    expect(phoneCount(14)).toBe(10);
  });
});

const overlaps = (x: number, y: number, b: Box, m: number) =>
  x > b.left - m && x < b.left + b.width + m && y > b.top - m && y < b.top + b.height + m;

// The Avatar hero at 1440x900, as measured on the dev server.
const DESK: HeroBoxes = {
  width: 1440,
  height: 540,
  logo: { left: 48, top: 240, width: 495, height: 90 },
  rest: { left: 48, top: 362, width: 120, height: 146 },
  image: { left: 480, top: 0, width: 960, height: 540 },
};
const PHONE: HeroBoxes = {
  width: 390,
  height: 470,
  logo: { left: 65, top: 190, width: 260, height: 50 },
  rest: { left: 135, top: 250, width: 120, height: 115 },
  image: { left: 0, top: 0, width: 390, height: 219 },
};

describe("zones and homes", () => {
  it("desktop homes stay off the logo, the text column and the face", () => {
    const zones = zonesFor(DESK);
    expect(zones.length).toBeGreaterThanOrEqual(2);
    const homes = homesFor(zones, 9, 1);
    expect(homes).toHaveLength(9);
    const faceLeft = 480 + 960 * 0.42;
    for (const h of homes) {
      expect(overlaps(h.x, h.y, DESK.logo as Box, 40)).toBe(false);
      expect(overlaps(h.x, h.y, DESK.rest as Box, 40)).toBe(false);
      expect(h.x).toBeLessThan(faceLeft + 1);
      expect(h.y).toBeGreaterThanOrEqual(64);
      expect(h.depth).toBeGreaterThanOrEqual(0.55);
      expect(h.depth).toBeLessThanOrEqual(1);
    }
  });
  it("phone homes stay off the logo and the centred column", () => {
    const homes = homesFor(zonesFor(PHONE), 6, 2);
    expect(homes).toHaveLength(6);
    for (const h of homes) {
      expect(overlaps(h.x, h.y, PHONE.logo as Box, 4)).toBe(false);
      expect(overlaps(h.x, h.y, PHONE.rest as Box, 20)).toBe(false);
      expect(h.x).toBeGreaterThan(0);
      expect(h.x).toBeLessThan(390);
    }
  });
  it("is deterministic per seed", () => {
    const z = zonesFor(DESK);
    expect(homesFor(z, 9, 7)).toEqual(homesFor(z, 9, 7));
  });
  it("splits the count by weight, exactly", () => {
    const z = zonesFor(DESK);
    expect(shares(z, 9).reduce((s, n) => s + n, 0)).toBe(9);
    expect(shares([], 5)).toEqual([]);
  });
  it("gives nothing for a collapsed hero", () => {
    expect(zonesFor({ width: 0, height: 0, logo: null, rest: null, image: null })).toEqual([]);
  });
});

describe("woodsprite simulation", () => {
  const style: WispStyle = { ribs: 13, tendrils: 4, drift: 1, sea: false };

  it("contracts fast and opens slowly", () => {
    expect(contraction(0)).toBeCloseTo(0);
    expect(contraction(0.24)).toBeCloseTo(1);
    expect(contraction(0.999)).toBeLessThan(0.01);
    // halfway through the contraction it is already mostly closed
    expect(contraction(0.11)).toBeGreaterThan(0.7);
  });

  it("keeps every rib and tendril segment at its length and stays finite", () => {
    const random = rng(3);
    const w = createWisp({ x: 600, y: 300, depth: 0.8 }, 31, style, random);
    settleWisp(w, style);
    for (let i = 0; i < 600; i++) {
      // a pointer that jumps around, then leaves
      const on = i < 400;
      w.role = on ? 2 : 0;
      w.slotRadius = 30;
      stepWisp(w, style, {
        t: i / 60,
        now: i * 16.7,
        px: on ? 400 + (i % 120) * 5 : null,
        py: on ? 250 : null,
        windX: 0,
      });
    }
    for (const c of [...w.ribs, ...w.tendrils]) {
      for (let k = 1; k < c.x.length; k++) {
        const d = Math.hypot(c.x[k] - c.x[k - 1], c.y[k] - c.y[k - 1]);
        expect(d).toBeCloseTo(c.len[k], 2);
        expect(c.len[k]).toBeLessThanOrEqual(c.seg + 1e-3);
      }
    }
    expect(Number.isFinite(w.x) && Number.isFinite(w.y)).toBe(true);
    expect(w.ribs[0].x).toHaveLength(RIB_NODES);
  });

  it("drifts home when free, and comes to a clinging slot near the pointer", () => {
    const w = createWisp({ x: 600, y: 300, depth: 1 }, 31, style, rng(5));
    w.x = 900;
    w.y = 120;
    settleWisp(w, style);
    for (let i = 0; i < 60 * 25; i++) stepWisp(w, style, { t: i / 60, now: i * 16.7, px: null, py: null, windX: 0 });
    expect(Math.hypot(w.x - 600, w.y - 300)).toBeLessThan(90);

    w.role = 2;
    w.slotRadius = 30;
    for (let i = 0; i < 60 * 12; i++) stepWisp(w, style, { t: i / 60, now: i * 16.7, px: 300, py: 200, windX: 0 });
    expect(Math.hypot(w.x - 300, w.y - 200)).toBeLessThan(80);
    // and it glows brighter while it clings
    expect(w.glow).toBeGreaterThan(1.3);
  });

  it("advancing chains once per 30 fps frame tracks the 60 Hz chains", () => {
    const a = createWisp({ x: 600, y: 300, depth: 0.9 }, 58, style, rng(11));
    const b = createWisp({ x: 600, y: 300, depth: 0.9 }, 58, style, rng(11));
    settleWisp(a, style);
    settleWisp(b, style);
    for (let i = 0; i < 600; i++) {
      const steer = { t: i / 60, now: i * 16.7, px: null, py: null, windX: 0 };
      stepWisp(a, style, steer);
      stepWisp(b, style, steer, i % 2 === 1 ? 2 : 0);
    }
    // Bodies identical; every rib tip within a few px.
    expect(b.x).toBeCloseTo(a.x, 6);
    let worst = 0;
    a.ribs.forEach((rib, i) => {
      const k = rib.x.length - 1;
      worst = Math.max(worst, Math.hypot(rib.x[k] - b.ribs[i].x[k], rib.y[k] - b.ribs[i].y[k]));
    });
    expect(worst).toBeLessThan(6);
  });

  it("ignores the pointer while startled", () => {
    const w = createWisp({ x: 600, y: 300, depth: 1 }, 31, style, rng(9));
    settleWisp(w, style);
    w.role = 2;
    w.slotRadius = 30;
    w.startledUntil = 1e9;
    for (let i = 0; i < 300; i++) stepWisp(w, style, { t: i / 60, now: i * 16.7, px: 100, py: 100, windX: 0 });
    expect(Math.hypot(w.x - 100, w.y - 100)).toBeGreaterThan(300);
  });
});
