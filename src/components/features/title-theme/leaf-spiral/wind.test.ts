import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { onWay, placeWind } from "./layout";
import { LEAF_FLOATS, Wind } from "./wind";

const logo = { left: 48, top: 108, width: 455, height: 208 };
const scene = placeWind(1440, 540, logo, { left: 480, top: 0, width: 960, height: 540 }, []);
const wind = () => new Wind(scene, createRng(7));
const run = (w: Wind, seconds: number) => {
  let moves = true;
  for (let i = 0; i < seconds * 60; i++) moves = w.step(1 / 60);
  return moves;
};

describe("the leaf spiral's place", () => {
  it("hangs in the clear sky beside the title, and small over it where the title stands on the picture", () => {
    expect(scene.home.x - scene.r).toBeGreaterThan(logo.left + logo.width);
    const narrow = placeWind(820, 540, logo, { left: -91, top: 0, width: 960, height: 540 }, []);
    expect(narrow.home.y + narrow.r).toBeLessThan(logo.top + 10);
  });
  it("lets the wind run through without a jump in the middle", () => {
    const [a, b] = [onWay(scene.way, 0.4999), onWay(scene.way, 0.5001)];
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(2);
  });
});

describe("the wind", () => {
  it("comes to rest after a breeze", () => {
    const w = wind();
    w.breeze(4.2, 0.55);
    expect(run(w, 1)).toBe(true);
    expect(run(w, 11)).toBe(false);
  });
  it("comes to the hand, spins up when the hand circles, and flies on when it is let go", () => {
    const w = wind();
    w.take({ x: 400, y: 300 });
    for (let i = 0; i < 90; i++) {
      const a = i * 0.2;
      w.lead({ x: 400 + Math.cos(a) * 70, y: 300 + Math.sin(a) * 70 }, { x: -Math.sin(a) * 840, y: Math.cos(a) * 840 });
      w.step(1 / 60);
    }
    expect(Math.hypot(w.c.x - 400, w.c.y - 300)).toBeLessThan(120);
    expect(w.spin).toBeGreaterThan(9);
    expect(w.tight).toBeGreaterThan(0.4);
    const x = w.c.x;
    w.release({ x: 1200, y: 0 });
    run(w, 0.3);
    expect(w.c.x).toBeGreaterThan(x + 250);
    run(w, 14);
    expect(Math.hypot(w.c.x - scene.home.x, w.c.y - scene.home.y)).toBeLessThan(2);
  });
  it("opens into the great spiral once and winds itself up again", () => {
    const w = wind();
    expect(w.greatSpiral()).toBe(true);
    run(w, 2.5);
    expect(w.open).toBe(1);
    expect(w.greatSpiral()).toBe(false);
    run(w, 16);
    expect(w.great).toBe(-1);
    const out = new Float32Array(w.leaves.length * LEAF_FLOATS);
    w.write(out);
    expect(out.every(Number.isFinite)).toBe(true);
  });
});
