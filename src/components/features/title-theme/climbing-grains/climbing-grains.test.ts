import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import type { SurfaceScene } from "../kit/surface";
import { Timeline } from "../kit/surface/events";
import { placeOf } from "./layout";
import { Play } from "./play";
import { STRIDE } from "./swarm";

/** The upper edge of WORLD WAR, share of the title's height; only the Z is higher. */
const WORDS = 0.33;
const ink = { left: 48, top: 152, width: 500, height: 150 };
const scene: SurfaceScene = { width: 1440, height: 540, phone: false, ink, texts: [], still: { left: 480, top: 0, width: 960, height: 540 }, people: [], corner: { x: 0, y: 0 } };

function run(play: Play, time: Timeline, from: number, seconds: number): number {
  let now = from;
  for (; now < from + seconds; now += 1 / 40) {
    time.step(now);
    play.step(now, 1 / 40);
  }
  return now;
}
const above = (play: Play, y: number) => {
  let n = 0;
  for (let i = 0; i < placeOf(scene).heap; i++) if (play.swarm.out[i * STRIDE + 1] < y && play.swarm.out[i * STRIDE] < 560) n++;
  return n;
};

describe("the crowd", () => {
  const time = new Timeline();
  const play = new Play(scene, placeOf(scene), time, createRng(7));

  it("lies still at first, below the words", () => {
    expect(play.step(0, 1 / 40)).toBe(false);
    expect(above(play, ink.top + WORDS * ink.height)).toBe(0);
  });

  it("goes over the title at the third click, comes down by itself and sleeps again", () => {
    play.click(3, 300, 230);
    let now = run(play, time, 0, 1.2);
    expect(above(play, ink.top + WORDS * ink.height)).toBeGreaterThan(120);
    now = run(play, time, now, 1.6);
    expect(above(play, ink.top + WORDS * ink.height)).toBeLessThan(5);
    now = run(play, time, now, 9);
    expect(play.step(now, 1 / 40)).toBe(false);
  }, 30_000); // A long simulation: seconds alone, more with every other test beside it.
});
