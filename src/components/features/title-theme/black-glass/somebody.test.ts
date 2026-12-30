import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import type { Stage, SurfaceScene } from "../kit/surface";
import { Timeline } from "../kit/surface/events";
import { BLACK_GLASS, somebodyAt, watched } from "./black-glass";

const scene: SurfaceScene = {
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 144, width: 446, height: 180 }, texts: [], people: [], corner: { x: 0, y: 0 },
  still: { left: 480, top: 0, width: 960, height: 540 },
};

function stage() {
  const time = new Timeline();
  let clock = 0;
  time.step(0);
  const play = BLACK_GLASS.play({ scene, time, rng: createRng(3), now: () => clock, field: { stroke: () => {} }, bits: { throw: () => {} } } as unknown as Stage);
  let moving = false;
  return {
    play,
    run(seconds: number) {
      for (const end = clock + seconds; clock < end; ) {
        clock += 0.05;
        time.step(clock);
        moving = play.step?.(0.05) ?? false;
      }
      return moving;
    },
    is: () => {
      const v = play.values?.() as { uHere: number; uSomebody: number[]; uCold: number; uRoomLight: number };
      return { here: v.uHere, head: v.uSomebody[2], x: v.uSomebody[0], cold: v.uCold, light: v.uRoomLight };
    },
  };
}

describe("somebody in the glass", () => {
  it("is gone when the hand moves and nearer when it rested, then nothing moves", () => {
    const s = stage();
    expect(s.run(1)).toBe(false);
    const before = s.is();
    expect(before.here).toBe(1);
    watched.moves++;
    s.run(0.5);
    expect(s.is().here).toBeLessThan(0.02);
    expect(s.run(6)).toBe(false);
    expect(s.is().here).toBe(1);
    expect(s.is().head).toBeGreaterThan(before.head);
  });
  it("stands behind the letters in the cold light and the room comes back", () => {
    const s = stage();
    s.run(1);
    s.play.click(3, 270, 230);
    s.run(3.2);
    expect(s.is().cold).toBe(1);
    expect(s.is().here).toBe(1);
    expect(s.is().x).toBe(scene.ink.left + scene.ink.width / 2);
    expect(s.run(12)).toBe(false);
    expect(s.is()).toMatchObject({ here: 1, cold: 0, light: 1 });
    expect(s.is().x).toBeGreaterThan(scene.ink.left + scene.ink.width);
  });
  it("comes to our shoulder, not out of the hero", () => {
    const [far, near] = [somebodyAt(scene, 0, false), somebodyAt(scene, 1, false)];
    expect(near[2]).toBeGreaterThan(far[2] * 1.4);
    expect(near[1] - near[2] / 2).toBeGreaterThan(0);
  });
});
