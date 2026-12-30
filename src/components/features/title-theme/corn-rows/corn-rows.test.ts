import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { Field, MOVE_FLOATS } from "./field";
import { placeCorn, plantCorn, topsAt } from "./layout";

const ink = { left: 48, top: 242, width: 499, height: 82 };
const scene = placeCorn({ width: 1440, height: 540, phone: false, ink, texts: [], still: { left: 480, top: 0, width: 960, height: 540 }, people: [], corner: { x: 0, y: 0 } });
const run = (f: Field, seconds: number, each: (t: number) => void = () => {}) => {
  let moves = true;
  for (let t = 0; t < seconds; t += 1 / 60) {
    moves = f.step(1 / 60, t);
    each(t);
  }
  return moves;
};
const lean = (f: Field) => f.stalks.reduce((most, _, i) => Math.max(most, Math.abs(f.move[i * MOVE_FLOATS])), 0);

describe("the corn", () => {
  it("lets only heads reach over the foot of the letters from the front", () => {
    for (const s of plantCorn(scene, createRng(7))) {
      // At the very edge of the screen, left of the letters, tall corn may stand.
      if (s.k <= scene.title || s.x < 26 || s.x > ink.left + ink.width) continue;
      expect(topsAt(scene, s.x, s.k)).toBeGreaterThan(ink.top + ink.height * 0.6);
    }
  });

  it("bends where something runs, then falls silent and sleeps", () => {
    const f = new Field(scene, createRng(7));
    let most = 0;
    f.click(1, 512, 404);
    run(f, 2.5, () => (most = Math.max(most, lean(f))));
    expect(most).toBeGreaterThan(0.4);
    expect(run(f, 16)).toBe(false);
    expect(lean(f)).toBeLessThan(0.2);
  });

  it("breaks the front stalks to a side, and they get up again", () => {
    const phone = placeCorn({ width: 390, height: 421, phone: true, ink: { left: 33, top: 187, width: 325, height: 53 }, texts: [], still: { left: 0, top: 0, width: 390, height: 219 }, people: [], corner: { x: 0, y: 0 } });
    for (const [s, x, y] of [[scene, 512, 404], [phone, 195, 281]] as const) {
      const f = new Field(s, createRng(7));
      const broken = () => f.stalks.filter((_, i) => Math.abs(f.move[i * MOVE_FLOATS + 3]) > 0.6).length;
      f.click(1, x, y);
      run(f, 2.2);
      expect(broken()).toBeGreaterThan(0);
      expect(run(f, 16)).toBe(false);
      expect(broken()).toBe(0);
    }
  });

  it("only bends under a hand: nothing lies down", () => {
    const f = new Field(scene, createRng(7));
    let most = 0;
    f.stroke({ from: { x: 380, y: 470 }, to: { x: 520, y: 460 }, speed: 700 } as Parameters<Field["stroke"]>[0]);
    run(f, 1.5, () => (most = Math.max(most, lean(f))));
    expect(most).toBeGreaterThan(0.2);
    expect(most).toBeLessThan(0.7);
    expect(lean(f)).toBeLessThan(0.2);
  });

  it("puts the red lamps out again after the third go", () => {
    const f = new Field(scene, createRng(7));
    f.click(3, 512, 404);
    run(f, 2);
    expect(f.red).toBeGreaterThan(0.9);
    expect(run(f, 18)).toBe(false);
    expect(f.red).toBe(0);
  });

  it("does not hear a slow hand, but a fast one", () => {
    const calls = (speed: number) => {
      const f = new Field(scene, createRng(7));
      f.stroke({ from: { x: 120, y: 400 }, to: { x: 420, y: 420 }, speed } as Parameters<Field["stroke"]>[0]);
      let far = 0;
      run(f, 1.6, () => f.stalks.forEach((s, i) => s.k < 30 && (far = Math.max(far, Math.abs(f.move[i * MOVE_FLOATS])))));
      return far;
    };
    expect(calls(1800)).toBeGreaterThan(calls(300) + 0.1);
  });
});
