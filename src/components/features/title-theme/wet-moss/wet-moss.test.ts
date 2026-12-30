import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { Grove } from "./grove";
import { bankTop, placeMoss } from "./layout";

const ink = { left: 48, top: 104, width: 500, height: 198 };
const scene = placeMoss({ width: 1440, height: 540, phone: false, ink, texts: [], still: { left: 479, top: 0, width: 961, height: 540 }, people: [], corner: { x: 0, y: 0 } });
const run = (g: Grove, seconds: number, each: () => void = () => {}, from = 0) => {
  let moves = true;
  for (let t = 0; t < seconds; t += 1 / 60) {
    moves = g.step(1 / 60, from + t);
    each();
  }
  return moves;
};
const pressed = (g: Grove) => g.grid.reduce((most, v, i) => (i % 4 < 3 ? Math.max(most, Math.abs(v)) : most), 0);

describe("the wet moss", () => {
  it("keeps the bank under the title, and few enough plants to draw", () => {
    const { forest } = new Grove(scene, createRng(7));
    for (let x = 0; x < scene.end; x += 20) expect(bankTop(scene, x)).toBeGreaterThan(ink.top + ink.height);
    expect(forest.sprigs.length).toBeGreaterThan(9000);
    expect(forest.sprigs.length).toBeLessThan(46000);
  });

  it("gives way to a hand, runs with water, comes up again and sleeps", () => {
    const g = new Grove(scene, createRng(7));
    g.stroke({ from: { x: 480, y: 440 }, to: { x: 640, y: 450 }, speed: 900, way: 160 });
    run(g, 0.4);
    expect(pressed(g)).toBeGreaterThan(0.5);
    expect(run(g, 12, undefined, 0.4)).toBe(false);
    expect(pressed(g)).toBe(0);
    expect(g.drops).toHaveLength(0);
  });

  it("lets its rain fall on the bank, and hangs new drops", () => {
    const g = new Grove(scene, createRng(7));
    let most = 0;
    g.click(1, 528, 394);
    run(g, 2, () => (most = Math.max(most, g.drops.filter((d) => d.kind === "fall").length)));
    expect(most).toBeGreaterThan(12);
    expect(run(g, 14, undefined, 2)).toBe(false);
    expect(g.hanging.every((h) => h.size === h.rest)).toBe(true);
  });

  it("closes the cloud again after the sun", () => {
    const g = new Grove(scene, createRng(7));
    g.click(3, 528, 394);
    run(g, 2);
    expect(g.sun).toBe(1);
    expect(run(g, 18, undefined, 2)).toBe(false);
    expect(g.sun).toBe(0);
  });
});
