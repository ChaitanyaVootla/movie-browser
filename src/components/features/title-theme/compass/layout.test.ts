import { describe, expect, it } from "vitest";
import { compassBounds } from "./geometry";
import { compassScene, imagePoint } from "./layout";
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
  it("phone: at least 45 px, at the right end below the logo, inside the screen", () => {
    const logo = { left: 73, top: 187, width: 242, height: 70 };
    const s = compassScene(390, 444, true, COMPASS_DEFAULTS, logo, { left: 0, top: 0, width: 390, height: 219 }, null);
    const b = compassBounds(s.geometry);
    expect(s.geometry.W).toBeGreaterThanOrEqual(45);
    expect(s.x + b.right).toBeLessThanOrEqual(390);
    expect(s.y + b.top).toBeGreaterThanOrEqual(logo.top + logo.height);
    expect(s.x).toBeGreaterThan(390 * 0.75);
  });
  it("maps an image point through cover + focal", () => {
    const p = imagePoint({ left: 0, top: 0, width: 960, height: 540 }, { w: 1920, h: 1080 }, "cover", { x: 0.72, y: 0.5 }, 0.5, 0.5);
    expect(p.x).toBeCloseTo(480);
    expect(p.y).toBeCloseTo(270);
  });
});
