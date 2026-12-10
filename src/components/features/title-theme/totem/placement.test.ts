import { describe, expect, it } from "vitest";
import { ROOF, besideLogo, imagePoint, parseObjectPosition } from "./placement";

const NAT = { width: 1280, height: 720 };

describe("parseObjectPosition", () => {
  it("reads percentages and keywords, falls back to the centre", () => {
    expect(parseObjectPosition("60% 45%")).toEqual({ x: 0.6, y: 0.45 });
    expect(parseObjectPosition("left top")).toEqual({ x: 0, y: 0 });
    expect(parseObjectPosition("")).toEqual({ x: 0.5, y: 0.5 });
    expect(parseObjectPosition(null)).toEqual({ x: 0.5, y: 0.5 });
    expect(parseObjectPosition("12px junk")).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe("imagePoint", () => {
  it("maps a filled 16:9 box directly (the desktop hero: picture at x 465, 960x540)", () => {
    const p = imagePoint({ left: 465, top: 0, width: 960, height: 540 }, NAT, "fill", { x: 0.6, y: 0.45 }, ROOF.desk.u, ROOF.desk.v);
    expect(p.x).toBeCloseTo(465 + 0.19 * 960);
    expect(p.y).toBeCloseTo(0.82 * 540);
    expect(p.pictureHeight).toBe(540);
    // In the seam right of the title, as the art direction asks (0.44 w of a 1425 hero).
    expect(p.x / 1425).toBeGreaterThan(0.42);
    expect(p.x / 1425).toBeLessThan(0.48);
  });

  it("crops a cover box by object-position", () => {
    // A box taller than 16:9: the picture is scaled to the height and cropped left/right.
    const box = { left: 0, top: 0, width: 400, height: 400 };
    const p = imagePoint(box, NAT, "cover", { x: 0.6, y: 0.45 }, 0.5, 0.5);
    const w = 1280 * (400 / 720);
    expect(p.pictureHeight).toBeCloseTo(400);
    expect(p.x).toBeCloseTo((400 - w) * 0.6 + 0.5 * w);
    expect(p.y).toBeCloseTo(200);
  });

  it("is exact for the phone picture (a 16:9 box, no crop)", () => {
    const p = imagePoint({ left: 0, top: 0, width: 390, height: 219 }, NAT, "cover", { x: 0.6, y: 0.45 }, ROOF.phone.u, ROOF.phone.v);
    expect(p.x).toBeCloseTo(ROOF.phone.u * 390, 0);
    expect(p.y).toBeCloseTo(ROOF.phone.v * 219.375, 0);
  });

  it("survives a missing natural size", () => {
    const p = imagePoint({ left: 0, top: 0, width: 160, height: 90 }, { width: 0, height: 0 }, "cover", { x: 0.5, y: 0.5 }, 1, 1);
    expect(p.x).toBeCloseTo(160);
    expect(p.y).toBeCloseTo(90);
  });
});

describe("besideLogo (v2)", () => {
  it("desktop: right of INCEPTION, on its baseline, about cap height, clear of the letters", () => {
    const logo = { left: 48, top: 278, width: 496, height: 53 };
    const s = besideLogo(logo, 1425, false, 1);
    expect(s.y).toBe(331);
    expect(s.height).toBeGreaterThan(45);
    expect(s.height).toBeLessThan(56);
    // the body (half-width ~0.37 h) does not reach the last letter
    expect(s.x - 0.4 * s.height).toBeGreaterThan(544);
  });

  it("phone: right of the centred logo, inside the screen", () => {
    const logo = { left: 65, top: 187, width: 260, height: 28 };
    const s = besideLogo(logo, 390, true, 1);
    expect(s.y).toBe(215);
    expect(s.x - 0.4 * s.height).toBeGreaterThan(325);
    expect(s.x + 0.5 * s.height).toBeLessThan(390);
    expect(s.height).toBeGreaterThanOrEqual(45);
  });

  it("phone, Inception (size 1.6): beside the logo, at least 55px tall, the body clear of the letters", () => {
    const logo = { left: 65, top: 187, width: 260, height: 28 };
    const s = besideLogo(logo, 390, true, 1.6);
    expect(s.y).toBe(215);
    expect(s.height).toBeGreaterThanOrEqual(55);
    expect(s.x - 0.37 * s.height).toBeGreaterThan(325);
    expect(s.x + 0.5 * s.height).toBeLessThanOrEqual(388);
  });

  it("stands on the last letter when there is no room beside it", () => {
    const logo = { left: 20, top: 100, width: 350, height: 30 };
    const s = besideLogo(logo, 390, true, 1);
    expect(s.y).toBe(100);
    expect(s.x).toBeLessThan(370);
  });

  it("keeps a tall logo box from making a giant top", () => {
    const s = besideLogo({ left: 40, top: 200, width: 300, height: 180 }, 1440, false, 1);
    expect(s.height).toBeLessThan(65);
  });
});
