import { describe, expect, it } from "vitest";
import { controlLabel, hitControl, hudScene, imageX, type HudControl, type HudSceneInput } from "./layout";
import { HUD_DEFAULTS } from "./params";

// The Iron Man hero as measured on the dev server (1440x900 desktop, 390x844 phone).
const DESK: HudSceneInput = {
  width: 1425,
  height: 612,
  sectionHeight: 540,
  phone: false,
  params: HUD_DEFAULTS,
  logo: { left: 48, top: 243, width: 500, height: 88 },
  column: { left: 48, top: 243, width: 500, height: 265 },
  controls: [
    { left: 48, top: 466, width: 155, height: 42, label: "WATCH" },
    { left: 128, top: 473, width: 28, height: 28, label: "JIOHOTSTAR" },
    { left: 48, top: 554, width: 85, height: 32, label: "TRAILER" },
  ],
  suitLeft: 916,
  pictureBottom: 540,
};
const PHONE: HudSceneInput = {
  width: 390,
  height: 478,
  sectionHeight: 410,
  phone: true,
  params: HUD_DEFAULTS,
  logo: { left: 65, top: 187, width: 260, height: 46 },
  column: null,
  controls: [],
  suitLeft: 183,
  pictureBottom: 219,
};

describe("hudScene", () => {
  it("desktop: outer ring about 14-16% of the hero's height across, home in the seam right of the logo (altitude ladder included)", () => {
    const s = hudScene(DESK);
    expect((2 * s.R) / DESK.sectionHeight).toBeGreaterThan(0.13);
    expect((2 * s.R) / DESK.sectionHeight).toBeLessThan(0.17);
    expect(s.home.x).toBeGreaterThanOrEqual(1425 * 0.44);
    expect(s.home.x - 2.0 * s.R).toBeGreaterThan(548);
    expect(s.home.y).toBeCloseTo(540 * 0.4, 0);
    // The brackets clear the logo's right edge.
    expect(s.home.x + 3.6 * s.R).toBeLessThan(916);
  });

  it("desktop: every glide spot keeps off the title column and out of the picture's right half", () => {
    const s = hudScene(DESK);
    expect(s.spots.length).toBeGreaterThan(4);
    for (const p of s.spots) {
      expect(p.x + 2.9 * s.R).toBeLessThanOrEqual(DESK.suitLeft ?? 0);
      expect(p.y - 1.45 * s.R).toBeGreaterThanOrEqual(64);
      const inColumn = p.x + 2.8 * s.R > 48 && p.x - 1.45 * s.R < 548 + 14 && p.y + 1.45 * s.R > 243 - 14 && p.y - 1.45 * s.R < 508 + 14;
      expect(inColumn).toBe(false);
    }
  });

  it("desktop: steps right of the column when the authored home would sit on it", () => {
    const s = hudScene({ ...DESK, params: { ...HUD_DEFAULTS, homeX: 0.2, homeY: 0.5 } });
    expect(s.home.x - 2.0 * s.R).toBeGreaterThan(548);
  });

  it("phone: 20% of the text block's width across, beside the logo, left of the suit", () => {
    const s = hudScene(PHONE);
    expect(2 * s.R).toBeCloseTo(260 * 0.2, 0);
    expect(s.home.y + 1.45 * s.R).toBeLessThan(187);
    expect(s.home.x).toBeLessThan(183);
    expect(s.spots.length).toBeGreaterThan(1);
  });

  it("the canvas has room for a ping and for a framed control", () => {
    const s = hudScene(DESK);
    expect(s.half).toBeGreaterThanOrEqual(Math.ceil(3.4 * s.R));
    expect(s.half).toBeGreaterThanOrEqual(155 / 2 + 2.9 * s.R);
  });

  it("scales with size", () => {
    expect(hudScene({ ...DESK, params: { ...HUD_DEFAULTS, size: 1.5 } }).R).toBeGreaterThan(hudScene(DESK).R * 1.4);
  });
});

describe("hitControl", () => {
  const ctrls: HudControl[] = DESK.controls;
  it("finds the smallest control under the point", () => {
    expect(hitControl(ctrls, 140, 487)?.label).toBe("JIOHOTSTAR");
    expect(hitControl(ctrls, 70, 487)?.label).toBe("WATCH");
    expect(hitControl(ctrls, 90, 570)?.label).toBe("TRAILER");
  });
  it("is null on empty space", () => {
    expect(hitControl(ctrls, 700, 200)).toBeNull();
  });
});

describe("controlLabel", () => {
  it("reads out a short upper-case name", () => {
    expect(controlLabel("Trailer")).toBe("TRAILER");
    expect(controlLabel("Watch on YouTube")).toBe("YOUTUBE");
    expect(controlLabel("Seen it?")).toBe("SEEN IT?");
    expect(controlLabel("Open your diary for this")).toBe("OPEN YOUR");
  });
});

describe("imageX", () => {
  it("maps an image column through fill and cover", () => {
    expect(imageX({ left: 465, top: 0, width: 960, height: 540 }, { w: 1280, h: 720 }, "fill", 0.8, 0.5)).toBe(945);
    // Cover, wider box: the image is scaled to the width, no horizontal crop.
    expect(imageX({ left: 0, top: 0, width: 390, height: 219 }, { w: 1280, h: 720 }, "cover", 0.8, 0.5)).toBeCloseTo(195, 0);
  });
});
