import { describe, expect, it } from "vitest";
import { placeCube } from "./layout";

const deskLogo = { left: 48, top: 177, width: 500, height: 154 };

describe("placeCube", () => {
  it("desktop: about 11% of the hero high, beside the logo's right end, clear of it", () => {
    const s = placeCube({ width: 1425, height: 540, logo: deskLogo, pictureHeight: 540, phone: false, size: 1 });
    expect(s.edge).toBeGreaterThanOrEqual(Math.round(540 * 0.11));
    expect(s.edge).toBeLessThanOrEqual(84);
    // The turning cube reaches about 0.85 edge from its centre: that never touches the logo.
    expect(s.homeX - s.edge * 0.85).toBeGreaterThan(deskLogo.left + deskLogo.width + 10);
    // In the seam, not in the team on the right.
    expect(s.homeX).toBeLessThanOrEqual(1425 * 0.5);
    // Level with the logo's upper half, under the navbar.
    expect(s.homeY).toBeGreaterThan(64 + s.edge * 0.85);
    expect(s.homeY).toBeLessThan(deskLogo.top + deskLogo.height / 2);
  });

  it("desktop without a logo: a sensible spot in the free left space", () => {
    const s = placeCube({ width: 1440, height: 540, logo: null, pictureHeight: 540, phone: false, size: 1 });
    expect(s.homeX / 1440).toBeGreaterThan(0.3);
    expect(s.homeX / 1440).toBeLessThanOrEqual(0.5);
    expect(s.homeY).toBeGreaterThan(64);
  });

  it("the size param scales the cube", () => {
    const a = placeCube({ width: 1425, height: 540, logo: deskLogo, pictureHeight: 540, phone: false, size: 1 });
    const b = placeCube({ width: 1425, height: 540, logo: deskLogo, pictureHeight: 540, phone: false, size: 1.3 });
    expect(b.edge).toBeGreaterThan(a.edge * 1.25);
  });

  it("phone: at least 45 px on screen, beside the logo's right end and inside the screen", () => {
    const logo = { left: 65, top: 187, width: 260, height: 80 };
    const s = placeCube({ width: 390, height: 444, logo, pictureHeight: 219, phone: true, size: 1 });
    expect(s.edge * 1.3).toBeGreaterThanOrEqual(45);
    expect(s.homeX - s.edge * 0.5).toBeGreaterThanOrEqual(logo.left + logo.width);
    expect(s.homeX + s.edge * 0.75).toBeLessThanOrEqual(390 - 8);
    expect(s.homeY).toBeGreaterThan(logo.top);
    expect(s.homeY).toBeLessThan(logo.top + logo.height / 2);
  });

  it("phone: a logo with no room beside it puts the cube above its right end", () => {
    const logo = { left: 20, top: 200, width: 350, height: 90 };
    const s = placeCube({ width: 390, height: 444, logo, pictureHeight: 219, phone: true, size: 1 });
    expect(s.homeY).toBeLessThan(logo.top);
    expect(s.homeX + s.edge * 0.75).toBeLessThanOrEqual(390 - 8);
  });
});
