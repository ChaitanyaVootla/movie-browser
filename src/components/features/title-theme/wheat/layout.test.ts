import { describe, expect, it } from "vitest";
import { AWN_REACH, phoneArtBottom, sceneKey, wheatScene } from "./layout";
import { WHEAT_DEFAULTS } from "./params";

const logo = { left: 48, top: 276, width: 600, height: 55 };
const rows = [{ left: 48, top: 363, width: 281, height: 144 }];

describe("wheatScene", () => {
  it("stands 120 stalks along the bottom from the left edge to ~0.55 of the width (desktop)", () => {
    const s = wheatScene(1440, 540, false, WHEAT_DEFAULTS, rows, logo, 7);
    expect(s.stalks).toHaveLength(120);
    expect(s.right).toBeCloseTo(1440 * 0.55);
    for (const st of s.stalks) {
      expect(st.x).toBeGreaterThanOrEqual(0);
      expect(st.x).toBeLessThanOrEqual(s.right);
    }
    // Rooted just under the hero's bottom edge; the band ends at it.
    expect(s.groundY).toBeGreaterThan(540);
    expect(s.band.top + s.band.height).toBe(540);
    expect(s.boxes).toEqual(rows);
    expect(s.dim).toBe(0.4);
  });

  it("is short (about 14% of the hero, v2), and no ear reaches into the logo", () => {
    const s = wheatScene(1440, 540, false, WHEAT_DEFAULTS, rows, logo, 3);
    const mean = s.stalks.reduce((m, st) => m + st.length, 0) / s.stalks.length;
    expect(mean / 540).toBeGreaterThan(0.1);
    expect(mean / 540).toBeLessThan(0.17);
    for (const st of s.stalks) {
      if (st.x < logo.left - 30 || st.x > logo.left + logo.width + 30) continue;
      expect(s.groundY - st.length - s.ear * AWN_REACH).toBeGreaterThanOrEqual(logo.top + logo.height + 9.9);
    }
    // Main body plainly visible at 1x: the band is well over 11% of the hero.
    expect(s.band.height / 540).toBeGreaterThan(0.2);
  });

  it("is sharp in the middle and out of focus at the two ends; the back row paints first", () => {
    const s = wheatScene(1440, 540, false, WHEAT_DEFAULTS, [], null, 11);
    for (const st of s.stalks) {
      const e = Math.abs(st.x - s.right / 2) / (s.right / 2);
      if (e < 0.5) expect(st.blur).toBe(0);
      if (e > 0.85) expect(st.blur).toBe(2);
    }
    const firstFront = s.stalks.findIndex((st) => st.depth === 1);
    expect(s.stalks.slice(firstFront).every((st) => st.depth === 1)).toBe(true);
  });

  it("gives a phone half the stalks (60) across the full width of the text block", () => {
    const s = wheatScene(390, 175, true, WHEAT_DEFAULTS, [], null, 5);
    expect(s.stalks).toHaveLength(60);
    expect(s.right).toBe(390);
    expect(s.band.width).toBeLessThanOrEqual(390);
  });

  it("on a phone stands in the picture above the logo, never down at the Watch row", () => {
    // Layer space on a phone starts at the picture's top (wheat.module.css); the logo sits under the picture.
    const phoneLogo = { left: 40, top: 185, width: 310, height: 40 };
    const watchRow = { left: 55, top: 320, width: 280, height: 40 };
    const s = wheatScene(390, 430, true, WHEAT_DEFAULTS, [phoneLogo, watchRow], phoneLogo, 5);
    expect(s.groundY).toBe(phoneArtBottom(390, phoneLogo));
    expect(s.groundY).toBeLessThanOrEqual(phoneLogo.top + phoneLogo.height * 0.35);
    expect(s.band.top + s.band.height).toBeLessThan(watchRow.top);
    // Plainly visible at 1x: stalks of 40px and more, ears included the field is ~45px+ tall.
    const mean = s.stalks.reduce((m, st) => m + st.length, 0) / s.stalks.length;
    expect(mean + s.ear * AWN_REACH).toBeGreaterThan(45);
  });

  it("is reproducible from its seed, and its key ignores the text rows", () => {
    const a = wheatScene(1440, 540, false, WHEAT_DEFAULTS, rows, logo, 9);
    const b = wheatScene(1440, 540, false, WHEAT_DEFAULTS, [], logo, 9);
    expect(a.stalks).toEqual(b.stalks);
    expect(sceneKey(a)).toBe(sceneKey(b));
    expect(sceneKey(wheatScene(1200, 540, false, WHEAT_DEFAULTS, rows, logo, 9))).not.toBe(sceneKey(a));
  });
});
