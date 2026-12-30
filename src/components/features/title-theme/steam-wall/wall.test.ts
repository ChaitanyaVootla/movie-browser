import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { wallOf } from "./wall";

const scene = (over: Partial<SurfaceScene>) => over as SurfaceScene;
const desk = scene({ width: 1440, height: 540, phone: false, ink: { left: 48, top: 201, width: 500, height: 123 }, still: { left: 480, top: 0, width: 960, height: 540 } });
const phone = scene({ width: 390, height: 440, phone: true, ink: { left: 65, top: 187, width: 260, height: 64 }, still: { left: 0, top: 0, width: 390, height: 219 } });

describe("wallOf", () => {
  it("starts on the still's crest and climbs out of the hero towards us", () => {
    const w = wallOf(desk);
    expect(w.x0).toBeGreaterThan(548);
    expect(w.crest(w.x0)).toBeGreaterThan(40);
    expect(w.crest(0)).toBeLessThan(-60);
  });

  it("counts the stones along the wall without going back", () => {
    const { along } = wallOf(desk);
    const us = Array.from({ length: 60 }, (_, i) => along(680 - i * 12));
    us.slice(1).forEach((u, i) => expect(u).toBeGreaterThan(us[i] ?? 0));
  });

  it("lies under the picture on a phone", () => {
    const w = wallOf(phone);
    expect(w.crest(0)).toBeGreaterThan(150);
    expect(w.crest(390)).toBeLessThan(187);
  });
});
