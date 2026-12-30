import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { placePhoton } from "./layout";
import { evenly, Photon, TRAIL } from "./photon";
import { spinStrands, STRAND_FLOATS } from "./strands";

const base = {
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 170, width: 500, height: 150 }, texts: [], people: [], corner: { x: 0, y: 0 },
  still: { left: 480, top: 0, width: 960, height: 540 },
};
const run = (p: Photon, from: number, to: number) => {
  let moving = true;
  for (let t = from; t < to; t += 0.05) moving = p.step(0.05, t);
  return moving;
};

describe("photon-fire", () => {
  it("spins the same threads every time, of numbers only", () => {
    const threads = spinStrands(createRng(5));
    expect(threads).toEqual(spinStrands(createRng(5)));
    expect(threads.every(Number.isFinite)).toBe(true);
    expect(threads.length % STRAND_FLOATS).toBe(0);
  });
  it("lays the tail evenly behind the hand and no longer than allowed", () => {
    const out = new Float32Array(TRAIL * 2);
    expect(evenly([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 1000, y: 0 }], TRAIL, 300, out)).toBe(300);
    expect([out[0], out[TRAIL * 2 - 2]]).toEqual([0, 300]);
    for (let k = 1; k < TRAIL; k++) expect(out[k * 2]).toBeGreaterThan(out[k * 2 - 2]);
    // One point, or the same one twice: no tail, no broken numbers.
    expect(evenly([{ x: 5, y: 5 }, { x: 5, y: 5 }], TRAIL, 300, out)).toBe(0);
    expect(out.every(Number.isFinite)).toBe(true);
  });
  it("gives the light back after full power and then rests", () => {
    const p = new Photon(placePhoton(base), createRng(1));
    p.step(0, 1);
    p.click(3, 400, 120);
    expect(run(p, 1, 4)).toBe(true);
    expect(p.star).toBeGreaterThan(0.5);
    expect(run(p, 4, 30)).toBe(false);
    expect([p.gather, p.ring, p.star, p.flare, p.grown]).toEqual([0, 0, 0, 0, 1]);
  });
  it("throws a bolt wherever the click lands, also during full power", () => {
    const p = new Photon(placePhoton(base), createRng(1));
    p.step(0, 1);
    p.click(3, 400, 120);
    run(p, 1, 2);
    p.click(1, 77, 33);
    expect([...p.bursts].some((x, i) => i % 4 === 0 && x === 77 && p.bursts[i + 1] === 33)).toBe(true);
  });
});
