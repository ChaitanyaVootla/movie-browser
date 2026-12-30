import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { placeRot } from "./layout";
import { MENDED, Rot } from "./rot";

const scene = placeRot({
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 256, width: 600, height: 98 }, texts: [],
  still: { left: 480, top: 0, width: 960, height: 540 }, people: [], corner: { x: 0, y: 0 },
});
/** Runs it as the page does: what was done is taken by the view every frame. */
const run = (rot: Rot, from: number, seconds: number, each?: (at: number) => void) => {
  let busy = true;
  for (let i = 1; i <= seconds * 60; i++) {
    busy = rot.step(1 / 60, from + i / 60);
    rot.ops.length = 0;
    each?.(from + i / 60);
  }
  return busy;
};

describe("data-rot", () => {
  it("rests until something happens", () => {
    expect(new Rot(scene, createRng(2)).step(1 / 60, 0.1)).toBe(false);
  });

  it("runs by itself for a while and is mended after that", () => {
    const rot = new Rot(scene, createRng(2));
    rot.alone(1);
    expect(run(rot, 0, 2)).toBe(true);
    expect(rot.since).toBeLessThan(0.1);
    expect(run(rot, 2, 1 + MENDED)).toBe(false);
    expect(rot.since).toBe(Infinity);
  });

  it("mends only after the last harm, however long the hand works", () => {
    const rot = new Rot(scene, createRng(2));
    for (let i = 0; i < 6; i++) {
      rot.stroke({ from: { x: 200, y: 200 }, to: { x: 240, y: 210 }, speed: 900, way: 60 });
      expect(rot.ops).toHaveLength(1);
      expect(run(rot, i, 1)).toBe(true);
    }
    expect(run(rot, 6, MENDED)).toBe(false);
    expect(rot.kick).toBe(0);
  });

  it("falls into blocks, lets one line walk through, is whole, and tears again", () => {
    const rot = new Rot(scene, createRng(2));
    const seen: string[] = [];
    const say = (what: string) => seen[seen.length - 1] !== what && seen.push(what);
    rot.click(3, 300, 300);
    const busy = run(rot, 0, 14, () => {
      if (rot.line >= 0) say("line");
      else if (rot.coarse > 0) say("blocks");
      else if (rot.torn === 0) say("whole");
      else if (rot.torn === 1) say("torn");
    });
    expect(seen).toEqual(["blocks", "line", "whole", "torn"]);
    expect(busy).toBe(false);
  });

  it("a click during the fall does not start it twice", () => {
    const rot = new Rot(scene, createRng(2));
    rot.click(3, 300, 300);
    run(rot, 0, 1);
    const at = rot.coarse;
    rot.click(3, 300, 300);
    run(rot, 1, 0.05);
    expect(rot.coarse).toBeGreaterThanOrEqual(at);
  });
});
