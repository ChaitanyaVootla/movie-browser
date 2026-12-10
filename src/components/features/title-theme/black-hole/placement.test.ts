import { describe, expect, it } from "vitest";
import { CLEARANCE, placeHole, type PlaceInput } from "./placement";

// Measured on the dev server (Dec 2026), plain white logo.
const desk1440: PlaceInput = {
  phone: false,
  viewportWidth: 1440,
  hero: { left: 0, top: 0, width: 1425, height: 540 },
  logo: { left: 48, top: 296, width: 494, height: 35 },
  box: { left: 29, top: -22, width: 520, height: 520 },
  navHeight: 64,
  defaultRadius: 0.13 * 520,
};
const desk1280: PlaceInput = {
  ...desk1440,
  viewportWidth: 1280,
  hero: { left: 0, top: 0, width: 1265, height: 480 },
  logo: { left: 48, top: 236, width: 494, height: 35 },
  box: { left: 25, top: -45, width: 512, height: 512 },
  defaultRadius: 0.13 * 512,
};
const phone: PlaceInput = {
  phone: true,
  viewportWidth: 390,
  hero: { left: 0, top: 0, width: 390, height: 383 },
  logo: { left: 65, top: 187, width: 260, height: 18 },
  box: { left: 27, top: 60, width: 335, height: 335 },
  navHeight: 0,
  defaultRadius: 0.115 * 335,
};

/** The bright parts (shadow, photon ring, lensed arcs) end this far below the centre. */
const lowestBright = (p: { y: number; radius: number }) => p.y + p.radius * CLEARANCE;

describe("placeHole", () => {
  it("keeps the hole's bright parts above the title and under the navbar (1440)", () => {
    const p = placeHole(desk1440);
    expect(lowestBright(p)).toBeLessThanOrEqual(296);
    expect(p.y - p.radius * CLEARANCE).toBeGreaterThanOrEqual(64);
    expect(p.radius).toBeCloseTo(desk1440.defaultRadius, 5); // room enough: today's size
    expect(p.x).toBeCloseTo(29 + 260, 5);
  });
  it("shrinks the hole where the band above the title is short (1280)", () => {
    const p = placeHole(desk1280);
    expect(p.radius).toBeLessThan(desk1280.defaultRadius);
    expect(lowestBright(p)).toBeLessThanOrEqual(236);
    expect(p.y - p.radius * CLEARANCE).toBeGreaterThanOrEqual(64);
  });
  it("never shrinks below 60% of the default, even with no room", () => {
    const p = placeHole({ ...desk1440, logo: { left: 48, top: 90, width: 494, height: 35 } });
    expect(p.radius).toBeCloseTo(desk1440.defaultRadius * 0.6, 5);
  });
  it("fades space out across the still's own fade on desktop", () => {
    const p = placeHole(desk1440);
    expect(p.skyXFull).toBeLessThan(p.skyXZero);
    expect(p.skyXZero).toBeLessThanOrEqual(0.45 * 1440);
    expect(p.skyRZero).toBe(0);
  });
  it("phone: the hole replaces the still, centred above the title, space everywhere", () => {
    const p = placeHole(phone);
    expect(lowestBright(p)).toBeLessThanOrEqual(187);
    expect(p.y - p.radius * CLEARANCE).toBeGreaterThanOrEqual(0);
    expect(p.x).toBeCloseTo(phone.hero.left + phone.hero.width / 2);
    expect(p.radius).toBeLessThanOrEqual(390 * 0.21);
    expect(p.skyXZero).toBe(Infinity);
    expect(p.skyRZero).toBe(0); // no radial edge: space fills the hero
  });
  it("falls back to the box centre before the logo is laid out", () => {
    const p = placeHole({ ...desk1440, logo: null });
    expect(Number.isFinite(p.y)).toBe(true);
    expect(p.radius).toBeGreaterThan(0);
  });
});
