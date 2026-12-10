import { describe, expect, it } from "vitest";
import { FLAME_MAX, placeGoblet } from "./layout";
import { GOBLET_DEFAULTS } from "./params";

const logo = { left: 72, top: 300, width: 420, height: 130 };

describe("placeGoblet", () => {
  it("stands the cup on the logo's top line near 0.24 w on desktop", () => {
    const s = placeGoblet({ width: 1440, height: 540, phone: false, logo, pictureHeight: 540 }, GOBLET_DEFAULTS);
    expect(s.side).toBe("top");
    expect(s.footY).toBe(logo.top + 2);
    expect(s.footX).toBeGreaterThanOrEqual(logo.left);
    expect(s.footX).toBeLessThanOrEqual(logo.left + logo.width);
    // Cup 9% and flame 16% of the hero when there is room.
    expect(s.flameH).toBeCloseTo(540 * 0.16, -1);
    expect(s.cupH).toBeCloseTo(540 * 0.09, -1);
    // The tallest flame stays under the navbar.
    expect(s.footY - s.cupH - s.flameH * FLAME_MAX).toBeGreaterThanOrEqual(64);
    // The scrap lands beside the title, in the seam.
    expect(s.landX).toBeGreaterThan(logo.left + logo.width);
    expect(s.landX).toBeLessThanOrEqual(720);
  });

  it("keeps the cup over the logo when the logo is short", () => {
    const s = placeGoblet(
      { width: 1440, height: 540, phone: false, logo: { left: 60, top: 300, width: 160, height: 90 }, pictureHeight: 540 },
      GOBLET_DEFAULTS
    );
    expect(s.footX).toBeLessThanOrEqual(220);
  });

  it("stands beside a tall logo set high, full size, clear of it and the navbar", () => {
    const high = { left: 48, top: 151, width: 413, height: 180 };
    const s = placeGoblet({ width: 1425, height: 540, phone: false, logo: high, pictureHeight: 540 }, GOBLET_DEFAULTS);
    expect(s.side).toBe("beside");
    expect(s.flameH).toBeCloseTo(540 * 0.16, -1);
    expect(s.footX - s.cupW / 2).toBeGreaterThan(high.left + high.width);
    expect(s.footX).toBeLessThan(1425 * 0.5);
    expect(s.footY - s.cupH - s.flameH * FLAME_MAX).toBeGreaterThanOrEqual(64);
    expect(s.landX).toBeGreaterThan(s.footX);
  });

  it("is 28% of the picture on a phone, beside the logo on its left", () => {
    const s = placeGoblet(
      { width: 390, height: 760, phone: true, logo: { left: 100, top: 400, width: 190, height: 80 }, pictureHeight: 430 },
      GOBLET_DEFAULTS
    );
    expect(s.cupH + s.flameH).toBeCloseTo(430 * 0.28, -1);
    expect(s.side).toBe("beside");
    expect(s.footX + s.cupW / 2).toBeLessThanOrEqual(100);
    expect(s.cupH).toBeGreaterThanOrEqual(40);
  });

  it("phone (Goblet of Fire): the flame stays left of the logo, far from Harry's face", () => {
    // The 390x844 hero: logo 103..286 x 187..267, picture 219 tall; Harry's face ~x 170-220, y 30-100.
    const logoP = { left: 103, top: 187, width: 183, height: 80 };
    const s = placeGoblet({ width: 390, height: 444, phone: true, logo: logoP, pictureHeight: 219 }, GOBLET_DEFAULTS);
    expect(s.side).toBe("beside");
    // The whole cup and flame (as wide as the cup, swaying a little) left of the letters, clear of the face.
    expect(s.footX + s.cupW * 0.75).toBeLessThan(logoP.left);
    expect(s.footX + s.cupW).toBeLessThan(150);
    // The tallest flame stays on screen.
    expect(s.footY - s.cupH - s.flameH * FLAME_MAX).toBeGreaterThanOrEqual(8);
    // The scrap lands right of the title block.
    expect(s.landX).toBeGreaterThan(logoP.left + logoP.width);
    expect(s.landX).toBeLessThanOrEqual(390 - 24);
  });

  it("phone: stands on the logo's left end when the gutter is too narrow", () => {
    const s = placeGoblet(
      { width: 390, height: 444, phone: true, logo: { left: 20, top: 187, width: 350, height: 80 }, pictureHeight: 219 },
      GOBLET_DEFAULTS
    );
    expect(s.side).toBe("top");
    expect(s.footY).toBe(189);
  });
});
