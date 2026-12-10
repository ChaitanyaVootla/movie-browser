import { describe, expect, it } from "vitest";
import { compassBounds } from "./geometry";
import { compassScene, imagePoint, PHONE_CORD_DROP } from "./layout";
import { COMPASS_DEFAULTS } from "./params";

describe("compass placement", () => {
  it("desktop: in the seam right of the logo, clear of the navbar, about 17% h across", () => {
    const logo = { left: 55, top: 170, width: 480, height: 145 };
    const s = compassScene(1425, 540, false, COMPASS_DEFAULTS, logo, { left: 465, top: 0, width: 960, height: 540 }, null);
    const b = compassBounds(s.geometry);
    expect(s.geometry.W).toBeGreaterThanOrEqual(0.16 * 540);
    expect(s.x + b.left).toBeGreaterThan(logo.left + logo.width + 10);
    expect(s.x).toBeLessThanOrEqual(1425 * 0.5);
    expect(s.y + b.top).toBeGreaterThanOrEqual(64 + 20);
    expect(s.x / 1425).toBeGreaterThan(0.4);
  });
  it("phone: large, in the picture's bottom-left, its lid on screen and its cord ending above the logo", () => {
    const logo = { left: 68, top: 187, width: 253, height: 80 };
    const s = compassScene(390, 444, true, COMPASS_DEFAULTS, logo, { left: 0, top: 0, width: 390, height: 219 }, null);
    const b = compassBounds(s.geometry);
    // Owner: 50px read small; now ~30% of the picture's height.
    expect(s.geometry.W).toBeGreaterThanOrEqual(60);
    expect(s.x + b.left).toBeGreaterThanOrEqual(8);
    expect(s.x + b.right).toBeLessThan(logo.left + 40);
    expect(s.y + b.top).toBeGreaterThanOrEqual(8);
    // Box and cord stay above the logo's top line.
    expect(s.y + b.bottom).toBeLessThan(logo.top);
    expect(s.y + PHONE_CORD_DROP * s.geometry.W).toBeLessThanOrEqual(logo.top);
  });
  it("maps an image point through cover + focal", () => {
    const p = imagePoint({ left: 0, top: 0, width: 960, height: 540 }, { w: 1920, h: 1080 }, "cover", { x: 0.72, y: 0.5 }, 0.5, 0.5);
    expect(p.x).toBeCloseTo(480);
    expect(p.y).toBeCloseTo(270);
  });
});
