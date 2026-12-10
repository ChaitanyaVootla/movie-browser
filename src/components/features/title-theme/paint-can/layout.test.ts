import { describe, expect, it } from "vitest";
import { CAN, canCentre, paintCanScene } from "./layout";
import { PAINT_CAN_DEFAULTS } from "./params";

const logo = { left: 48, top: 250, width: 500, height: 80 };
const picture = { left: 465, top: 0, width: 960, height: 540 };
const face = { x: 1137, y: 162, r: 121 };

describe("paint can placement", () => {
  it("desktop: hangs from above the top edge in the gap between the logo and the face, about 20% h across", () => {
    const s = paintCanScene(1425, 540, false, PAINT_CAN_DEFAULTS, logo, picture, face);
    expect(s.W).toBeGreaterThanOrEqual(0.19 * 540);
    expect(s.pivotY).toBeLessThan(0);
    expect(s.pivotX - s.W / 2).toBeGreaterThan(logo.left + logo.width + 20);
    expect(s.pivotX + s.W / 2).toBeLessThan(face.x - face.r);
    // The whole can is below the navbar and inside the hero.
    expect(s.pivotY + s.rope).toBeGreaterThan(64 + 40);
    expect(s.pivotY + s.rope + (CAN.bail + CAN.body) * s.W).toBeLessThan(540 - 40);
  });
  it("the big swing never reaches the face and only brushes the logo", () => {
    const s = paintCanScene(1425, 540, false, PAINT_CAN_DEFAULTS, logo, picture, face);
    expect(s.maxSwing).toBeGreaterThan((12 * Math.PI) / 180);
    expect(s.maxSwing).toBeLessThanOrEqual((PAINT_CAN_DEFAULTS.swing * Math.PI) / 180 + 1e-9);
    const right = canCentre(s, s.maxSwing);
    const left = canCentre(s, -s.maxSwing);
    expect(right.x + s.W / 2).toBeLessThanOrEqual(face.x - face.r + 1);
    expect(left.x - s.W / 2).toBeGreaterThanOrEqual(logo.left + logo.width - s.W * 0.13);
  });
  it("a narrow gap lowers the swing instead of crossing the face", () => {
    const near = { x: 760, y: 160, r: 60 };
    const s = paintCanScene(1425, 540, false, PAINT_CAN_DEFAULTS, logo, picture, near);
    expect(s.maxSwing).toBeLessThan((20 * Math.PI) / 180);
  });
  it("phone: at least 45px, in the picture's top-left, the whole can above the logo and on screen", () => {
    const plogo = { left: 65, top: 187, width: 260, height: 46 };
    const s = paintCanScene(390, 406, true, PAINT_CAN_DEFAULTS, plogo, { left: 0, top: 0, width: 390, height: 219 }, { x: 273, y: 66, r: 51 });
    expect(s.W).toBeGreaterThanOrEqual(45);
    expect(s.pivotY + s.rope + (CAN.bail + CAN.body) * s.W).toBeLessThan(plogo.top);
    expect(canCentre(s, -s.maxSwing).x - s.W / 2).toBeGreaterThanOrEqual(3);
    expect(canCentre(s, s.maxSwing).x + s.W / 2).toBeLessThan(273 - 51 + 1);
    expect(s.maxSwing).toBeGreaterThan((9 * Math.PI) / 180 - 1e-9);
  });
});
