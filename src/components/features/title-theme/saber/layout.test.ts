import { describe, expect, it } from "vitest";
import { containedRect, saberScene, swellCap } from "./layout";
import { SABER_DEFAULTS } from "./params";

// The Star Wars hero as measured on the dev page (desktop 1440x900, phone 390x844).
const DESK_LOGO = { left: 48, top: 151, width: 336, height: 180 };
const PHONE_LOGO = { left: 120, top: 187, width: 150, height: 80 };

describe("saberScene", () => {
  it("lies under the logo like an underline when the gap to the meta row holds it", () => {
    const s = saberScene(1425, 540, false, SABER_DEFAULTS, DESK_LOGO, 363);
    expect(s.placement).toBe("under");
    // Hilt 15% of the hero's height times 1.35 (about 110x18px), at the logo's left end.
    expect(s.L).toBe(109);
    expect(s.D).toBe(18);
    expect(s.hiltX).toBe(48);
    expect(s.emitterX).toBe(48 + 109);
    // Between the logo and the meta row, the glow's bright body clear of both.
    expect(s.y).toBeGreaterThan(331);
    expect(s.y + s.glow * 0.45).toBeLessThan(363);
    expect(s.y - s.glow * 0.45).toBeGreaterThan(331 - 2);
    // The blade: a white core 4px, the glow six times that, about a third of the width, to ~0.42-0.45 w.
    expect(s.core).toBe(4);
    expect(s.glow).toBe(24);
    expect(s.bladeLen).toBeGreaterThan(1425 * 0.3);
    expect(s.emitterX + s.bladeLen).toBeLessThanOrEqual(1425 * 0.45 + 1);
  });

  it("lies above the logo when the meta row leaves no room under it", () => {
    const s = saberScene(390, 444, true, SABER_DEFAULTS, PHONE_LOGO, 279);
    expect(s.placement).toBe("above");
    expect(s.y).toBeLessThan(PHONE_LOGO.top);
    expect(s.y - s.glow * 0.45).toBeGreaterThan(0);
    // Phone: at least 45px of hilt, and the blade as long as the logo is wide, on screen.
    expect(s.L).toBeGreaterThanOrEqual(45);
    expect(s.bladeLen).toBeLessThanOrEqual(PHONE_LOGO.width);
    expect(s.emitterX + s.bladeLen).toBeLessThanOrEqual(390 - 10);
  });

  it("never sits on the meta row, whatever the gap", () => {
    for (let gap = 0; gap < 80; gap += 3) {
      const meta = DESK_LOGO.top + DESK_LOGO.height + gap;
      const s = saberScene(1425, 540, false, SABER_DEFAULTS, DESK_LOGO, meta);
      const half = Math.max(s.D * 0.73, s.glow * 0.45);
      if (s.placement === "under") expect(s.y + half).toBeLessThan(meta);
      else expect(s.y + half).toBeLessThan(DESK_LOGO.top);
    }
  });

  it("scales with size and keeps to where the direction puts it with no logo", () => {
    const small = saberScene(1425, 540, false, { ...SABER_DEFAULTS, size: 1 }, DESK_LOGO, 400);
    expect(small.L).toBe(81);
    // On a big screen the hilt stops growing at 112px, so it still fits under the logo.
    const wide = saberScene(1905, 720, false, SABER_DEFAULTS, { left: 48, top: 259, width: 448, height: 180 }, 471);
    expect(wide.L).toBe(112);
    expect(wide.placement).toBe("under");
    const none = saberScene(1440, 540, false, SABER_DEFAULTS, null, null);
    expect(none.hiltX).toBeCloseTo(72, 0);
    expect(none.y).toBeCloseTo(540 * 0.63, 0);
  });
});

describe("swellCap", () => {
  it("keeps the swollen glow's body 4px off the meta row (none left at 1440: brighter instead)", () => {
    // 1440x900: the gap (32px) leaves no room to widen; the pointer must brighten it instead.
    expect(swellCap(saberScene(1425, 540, false, SABER_DEFAULTS, DESK_LOGO, 363))).toBe(0);
    // A little more room: the swell is capped exactly at the clearance.
    for (const meta of [370, 375, 380]) {
      const s = saberScene(1425, 540, false, SABER_DEFAULTS, DESK_LOGO, meta);
      const cap = swellCap(s);
      expect(cap).toBeGreaterThan(0);
      expect(s.y + s.glow * 0.5 * (1 + 0.075 + cap)).toBeLessThanOrEqual(meta - 4 + 0.01);
    }
  });

  it("allows the full swell when there is room, or when the saber lies above the logo", () => {
    const roomy = saberScene(1425, 540, false, SABER_DEFAULTS, DESK_LOGO, 420);
    expect(swellCap(roomy)).toBeCloseTo(0.42, 5);
    const above = saberScene(390, 444, true, SABER_DEFAULTS, PHONE_LOGO, 279);
    expect(swellCap(above)).toBeCloseTo(0.42, 5);
  });
});

describe("the face in the picture", () => {
  it("stops the blade short of it (a tablet, where Luke stands right by the logo)", () => {
    const logo = { left: 32, top: 200, width: 300, height: 160 };
    const luke = { x: 335, y: 242, r: 53 };
    const free = saberScene(800, 1000, false, SABER_DEFAULTS, logo, 384, 600);
    const kept = saberScene(800, 1000, false, SABER_DEFAULTS, logo, 384, 600, luke);
    expect(kept.bladeLen).toBeLessThan(free.bladeLen);
    const tip = kept.emitterX + kept.bladeLen;
    expect(Math.hypot(luke.x - tip, luke.y - kept.y)).toBeGreaterThan(luke.r + kept.glow * 0.5);
  });

  it("leaves the blade alone when the face is far from it (the desktop)", () => {
    const luke = { x: 1020, y: 218, r: 48 };
    const s = saberScene(1425, 540, false, SABER_DEFAULTS, DESK_LOGO, 363, 540, luke);
    expect(s.bladeLen).toBe(saberScene(1425, 540, false, SABER_DEFAULTS, DESK_LOGO, 363).bladeLen);
  });
});

describe("containedRect", () => {
  it("finds a contained image's drawn box, aligned left", () => {
    const r = containedRect({ left: 0, top: 0, width: 400, height: 100 }, { w: 1000, h: 500 }, { x: 0, y: 0.5 });
    expect(r).toEqual({ left: 0, top: 0, width: 200, height: 100 });
  });
});
