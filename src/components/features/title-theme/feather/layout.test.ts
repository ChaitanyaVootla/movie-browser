import { describe, expect, it } from "vitest";
import { featherScene, imagePoint } from "./layout";
import { FEATHER_DEFAULTS } from "./params";

describe("imagePoint", () => {
  it("maps a point of a filled image straight onto its box", () => {
    const p = imagePoint({ left: 465, top: 0, width: 960, height: 540 }, { w: 1280, h: 720 }, "fill", { x: 0.72, y: 0.45 }, 0.7, 0.12);
    expect(p.x).toBeCloseTo(465 + 0.7 * 960);
    expect(p.y).toBeCloseTo(0.12 * 540);
  });

  it("honours object-position when the image is cropped by cover", () => {
    // A 16:9 image in a square box: cropped left and right, focal at 72%.
    const p = imagePoint({ left: 0, top: 0, width: 400, height: 400 }, { w: 1600, h: 900 }, "cover", { x: 0.72, y: 0.5 }, 0.5, 0.5);
    const drawnW = 1600 * (400 / 900);
    expect(p.x).toBeCloseTo((400 - drawnW) * 0.72 + drawnW / 2);
    expect(p.y).toBeCloseTo(200);
  });
});

describe("featherScene", () => {
  it("desktop: roams the sky left of the subject, lands at the foot near 0.45 w", () => {
    const s = featherScene(1425, 540, false, FEATHER_DEFAULTS, null);
    expect(s.length).toBeGreaterThan(0.13 * 540);
    expect(s.length).toBeLessThan(0.2 * 540);
    expect(s.roam.left + s.roam.width).toBeLessThanOrEqual(0.5 * 1425 + 1);
    expect(s.roam.top).toBeGreaterThan(64); // below the navbar
    expect(s.groundY).toBeGreaterThan(540 * 0.9);
    expect(s.landX).toBeCloseTo(0.45 * 1425);
    expect(s.swingMin).toBeCloseTo(0.12 * 1425);
    expect(s.swingMax).toBeCloseTo(0.18 * 1425);
  });

  it("phone: lands on the floor of the picture, left of the centred text", () => {
    const s = featherScene(390, 444, true, FEATHER_DEFAULTS, null, { left: 0, top: 0, width: 390, height: 219 });
    expect(s.groundY).toBeGreaterThan(160);
    expect(s.groundY).toBeLessThan(219);
    expect(s.landX).toBeLessThan(0.2 * 390);
    expect(s.roam.height).toBeGreaterThan(60);
  });

  it("scales with the size param", () => {
    const a = featherScene(1425, 540, false, FEATHER_DEFAULTS, null);
    const b = featherScene(1425, 540, false, { ...FEATHER_DEFAULTS, size: 1.4 }, null);
    expect(b.length).toBeGreaterThan(a.length * 1.3);
  });
});
