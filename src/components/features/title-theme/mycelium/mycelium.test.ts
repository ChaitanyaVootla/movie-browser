import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import type { SurfaceScene } from "../kit/surface";
import { Timeline } from "../kit/surface/events";
import { grow, Living } from "./growth";
import { placeOf } from "./layout";
import { Play } from "./play";

const ink = { left: 48, top: 196, width: 500, height: 106 };
const scene: SurfaceScene = {
  width: 1440, height: 540, phone: false, ink, texts: [{ left: 62, top: 336, width: 540, height: 18 }],
  still: { left: 480, top: 0, width: 960, height: 540 }, people: [{ x: 900, y: 540 }, { x: 950, y: 150 }, { x: 1300, y: 150 }, { x: 1300, y: 540 }], corner: { x: 0, y: 0 },
};
/** Bars instead of letters. */
const letters = { w: 100, h: 20, alpha: Array.from({ length: 2000 }, (_, i) => (i % 10 < 6 ? 255 : 0)) };

describe("mycelium", () => {
  it("comes back from the stump after it was torn", () => {
    const web = grow({ goals: [{ x: 100, y: 0 }], roots: [{ x: 0, y: 0 }], step: 5, near: 6, far: 200, most: 50, tip: 1, thickest: 5, least: 1, shut: () => false }, createRng(1));
    const living = new Living(web, 5, 1, 1);
    for (let i = 5; i < web.n; i++) living.tear(i, 0.5);
    for (let t = 0; t < 0.4; t += 0.05) living.step(0.05);
    expect(living.there[web.n - 1]).toBe(0);
    for (let t = 0; t < 6; t += 0.05) living.step(0.05);
    expect(living.there[web.n - 1]).toBe(1);
    expect(living.step(0.05)).toBe(false);
  });

  it("stays off the texts and the two people", () => {
    const { web } = placeOf(scene, letters, createRng(7));
    expect(web.n).toBeGreaterThan(400);
    for (let i = 0; i < web.n; i++) {
      expect(web.y[i] > 336 && web.y[i] < 354 && web.x[i] < 602).toBe(false);
      expect(web.x[i] > 960 && web.y[i] > 160).toBe(false);
    }
  });

  it("frees the title after the great bloom and falls asleep again", () => {
    const time = new Timeline();
    const play = new Play(scene, placeOf(scene, letters, createRng(7)), time, createRng(7));
    play.click(3, 300, 250);
    let moving = true;
    for (let now = 0; now < 24; now += 1 / 30) {
      time.step(now);
      moving = play.step(1 / 30);
    }
    expect(moving).toBe(false);
  });
});
