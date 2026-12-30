import { describe, expect, it } from "vitest";
import { COLS, ROWS, Wobble } from "./wobble";

const jelly = () => new Wobble({ left: 0, top: 0, width: 280, height: 280 }, 40);
const run = (w: Wobble, seconds: number) => {
  let last = false;
  for (let t = 0; t < seconds; t += 1 / 60) last = w.step(1 / 60);
  return last;
};

describe("Wobble", () => {
  it("does nothing until it is touched", () => {
    expect(jelly().step(1 / 60)).toBe(false);
  });
  it("carries a blow on the left to the far right", () => {
    const w = jelly();
    w.hit(0, 0, 700, 0, 60);
    let most = 0;
    for (let t = 0; t < 0.8; t += 1 / 60) {
      w.step(1 / 60);
      most = Math.max(most, Math.abs(w.x[COLS - 1]));
    }
    expect(most).toBeGreaterThan(1.5);
  });
  it("swings back over its place and comes to rest", () => {
    const w = jelly();
    w.pull(140, 0, 30, 0, 200);
    let least = 0;
    for (let t = 0; t < 1; t += 1 / 60) {
      w.step(1 / 60);
      least = Math.min(least, w.x[3]);
    }
    expect(least).toBeLessThan(-3);
    expect(run(w, 5)).toBe(false);
    expect(Math.max(...w.x)).toBe(0);
  });
  it("stays in bounds under hard blows and long frames, and keeps its foot calmer than its top", () => {
    const w = jelly();
    for (let i = 0; i < 40; i++) {
      w.burst(140, 140, 4000, 90);
      w.step(0.5);
    }
    for (const v of [...w.x, ...w.y]) expect(Math.abs(v)).toBeLessThanOrEqual(40);
    const calm = jelly();
    calm.land(600);
    calm.step(0.1);
    expect(Math.abs(calm.y[3])).toBeGreaterThan(Math.abs(calm.y[(ROWS - 1) * COLS + 3]));
  });
});
