import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { Colony, type Seat } from "./colony";
import { grow, STRIDE } from "./grow";

const seats: Seat[] = Array.from({ length: 40 }, (_, i) => ({ x: 100 + i * 12, y: 300, size: 12, turn: 0, lean: 0, light: 1 }));
const colony = () => new Colony(seats, { x: 400, y: 150, wide: 300, high: 100 }, createRng(3));
const run = (c: Colony, seconds: number) => {
  let moves = false;
  for (let i = 0; i < seconds * 60; i++) moves = c.step(1 / 60);
  return moves;
};

describe("colony", () => {
  it("only lets those near the hand rise, and they come home and sit still", () => {
    const c = colony();
    expect(c.startle(160, 300, 60, 1.5)).toBe(true);
    expect(c.flies.filter((f) => f.up !== null).length).toBeLessThan(15);
    run(c, 0.6);
    expect(c.flies.some((f) => f.y < 270)).toBe(true);
    expect(run(c, 12)).toBe(false);
    for (const f of c.flies) expect([f.x, f.y]).toEqual([f.seat.x, f.seat.y]);
  });
  it("all rise at once and all come back", () => {
    const c = colony();
    c.rise(4);
    run(c, 2.5);
    expect(c.flies.every((f) => f.up !== null)).toBe(true);
    expect(run(c, 14)).toBe(false);
  });
});

it("grows a whole mesh without a broken corner", () => {
  const mesh = grow([{ x: 0, y: 0, size: 150, far: 0 }], [{ x: 0, y: 0, r: 20, side: 1 }], createRng(5));
  expect(mesh.length % (STRIDE * 3)).toBe(0);
  expect(mesh.every(Number.isFinite)).toBe(true);
});
