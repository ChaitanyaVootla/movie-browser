import { describe, expect, it } from "vitest";
import { DROPS, Films } from "./films";

const film = (x: number, y: number) => ({ x, y, hx: 80, hy: 140, tilt: 0 });
const none = { x: -9999, y: -9999, hx: 1, hy: 1, tilt: 0 };
const make = () => new Films([film(300, 270), film(690, 180), film(1320, 190), none], { x: 430, y: 250 });
const run = (f: Films, seconds: number) => {
  let moves = true;
  for (let t = 0; t < seconds; t += 1 / 60) moves = f.step(1 / 60);
  return moves;
};

describe("the films on the light box", () => {
  it("go with the hand and slide home by themselves", () => {
    const f = make();
    f.stroke({ x: 690, y: 180 }, { x: 450, y: 220 }, 2000);
    expect(f.held).toBe(1);
    expect(f.loose[1].x).toBe(-240);
    f.held = -1;
    expect(run(f, 9)).toBe(false);
    expect(f.loose[1]).toMatchObject({ x: 0, y: 0, tilt: 0 });
  });

  it("take contrast medium from a stroke over the big one, also from a fast one with few events, and never too much", () => {
    const f = make();
    f.stroke({ x: 60, y: 200 }, { x: 500, y: 260 }, 4000);
    expect(f.held).toBe(0);
    expect(f.drops.length).toBeGreaterThan(5);
    for (let i = 0; i < 60; i++) f.stroke({ x: 60 + i * 5, y: 200 }, { x: 65 + i * 5, y: 200 }, 900);
    expect(f.drops.length).toBeLessThanOrEqual(DROPS);
  });

  it("come to life for some seconds and then hang still again", () => {
    const f = make();
    f.wake();
    run(f, 2);
    expect(f.life().much).toBe(1);
    expect(run(f, 12)).toBe(false);
    expect(f.busy).toBe(false);
  });
});
