import { describe, expect, it } from "vitest";
import { CORNER, type Vec3 } from "../kit/mesh/mesh";
import { createRng } from "../kit/rng";
import type { Go, SurfaceScene } from "../kit/surface";
import { Timeline } from "../kit/surface/events";
import { BIG_SAIL, rigOf } from "./big-sail";
import { move } from "./hat";
import { ACROSS, DOWN } from "./sail";

const scene = (width: number, height: number, ink: number[], still: number[], phone = false): SurfaceScene => ({
  width, height, phone, texts: [], people: [], corner: { x: 0, y: 0 },
  ink: { left: ink[0], top: ink[1], width: ink[2], height: ink[3] }, still: { left: still[0], top: still[1], width: still[2], height: still[3] },
});
const DESK = scene(1440, 540, [48, 124, 500, 178], [512, 0, 960, 540]);
const PHONE = scene(390, 499, [38, 187, 315, 112], [0, 0, 390, 219], true);

const [HAT_AROUND, HAT_ROWS, BONE] = [41, 14, 32];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Does the line a-b go through the triangle? */
function through(a: Vec3, b: Vec3, [p, q, r]: readonly Vec3[]): boolean {
  const [way, e, f] = [sub(b, a), sub(q, p), sub(r, p)];
  const h = cross(way, f);
  const d = dot(e, h);
  if (Math.abs(d) < 1e-9) return false;
  const s = sub(a, p);
  const u = dot(s, h) / d;
  const g = cross(s, e);
  const v = dot(way, g) / d;
  const t = dot(f, g) / d;
  return u >= 0 && v >= 0 && u + v <= 1 && t >= 0 && t <= 1;
}

/** The drawn corners themselves, not the numbers the hat is held by: true cuts of its brim, crown and cord with the cloth, and how near they come. */
function look(points: Float32Array, bones: readonly number[]): { cuts: number; near: number } {
  const first = points.length / CORNER - HAT_ROWS * HAT_AROUND;
  const at = (n: number): Vec3 => [points[n * CORNER], points[n * CORNER + 1], points[n * CORNER + 2]];
  const [cord, bone] = [bones.slice(16, 32), bones.slice(BONE, BONE + 16)];
  const hat = Array.from({ length: HAT_ROWS * HAT_AROUND }, (_, n) => move(bone, at(first + n)));
  const lines: [Vec3, Vec3][] = [];
  for (const row of [3, 9, 11, 12]) for (let m = 0; m < HAT_AROUND - 1; m++) lines.push([hat[row * HAT_AROUND + m], hat[row * HAT_AROUND + m + 1]]);
  for (let m = 0; m < HAT_AROUND - 1; m += 2) lines.push([hat[7 * HAT_AROUND + m], hat[10 * HAT_AROUND + m]], [hat[10 * HAT_AROUND + m], hat[12 * HAT_AROUND + m]]);
  // The cord: its 8 rings of 8 corners stand just before the hat.
  const rope = first - 64;
  for (let m = 0; m < 7; m += 2) lines.push([move(cord, at(rope + m)), move(cord, at(rope + 56 + m))]);
  const box = [0, 1, 2].map((c) => [Math.min(...hat.map((p) => p[c])) - 2, Math.max(...hat.map((p) => p[c])) + 2]);
  let [cuts, near] = [0, 1e6];
  for (let j = 0; j < DOWN - 1; j++) for (let i = 0; i < ACROSS - 1; i++) {
    const n = j * ACROSS + i;
    const four = [at(n), at(n + 1), at(n + ACROSS), at(n + ACROSS + 1)];
    if ([0, 1, 2].some((c) => four.every((p) => p[c] < box[c][0]) || four.every((p) => p[c] > box[c][1]))) continue;
    let here = 1e6;
    for (let m = 0; m < HAT_AROUND; m++) for (const row of [3, 9, 11, 12]) here = Math.min(here, Math.hypot(...sub(hat[row * HAT_AROUND + m], four[0])));
    near = Math.min(near, here);
    // Longer than any line or cell here: nothing can meet.
    if (here > 30) continue;
    for (const [a, b] of lines) if (through(a, b, [four[0], four[1], four[2]]) || through(a, b, [four[1], four[3], four[2]])) cuts++;
    // The cloth's own lines through the brim: two rings of it, as strips.
    for (const [a, b] of [[four[0], four[1]], [four[0], four[2]]]) for (let m = 0; m < HAT_AROUND - 1; m += 2) {
      const [p, q, r, s] = [hat[8 * HAT_AROUND + m], hat[8 * HAT_AROUND + m + 2], hat[12 * HAT_AROUND + m], hat[12 * HAT_AROUND + m + 2]];
      if (through(a, b, [p, q, r]) || through(a, b, [q, s, r])) cuts++;
    }
  }
  return { cuts, near };
}

function storm(s: SurfaceScene, seconds: number, seed: number, hands: (t: number, play: ReturnType<typeof BIG_SAIL.play>, rng: () => number) => void) {
  const rng = createRng(seed);
  const time = new Timeline();
  let clock = 0;
  const play = BIG_SAIL.play({ scene: s, time, rng, now: () => clock, tops: null });
  const all: { t: number; cuts: number; near: number }[] = [];
  let points = play.points?.() ?? new Float32Array();
  const see = () => all.push({ t: clock, ...look((points = play.points?.() ?? points), play.bones()) });
  see();
  for (let i = 0; i < seconds * 60; i++) {
    clock += 1 / 60;
    time.step(clock);
    hands(clock, play, rng);
    play.step(1 / 60);
    if (i % 4 === 0) see();
  }
  see();
  return all;
}

describe.each([["desktop", DESK], ["phone", PHONE]])("the hat on the sail, %s", (_, s) => {
  const { hat, k } = rigOf(s);

  it("lies on the cloth at rest and touches it", () => {
    const [rest] = storm(s, 0, 1, () => {});
    expect(rest.cuts).toBe(0);
    // Measured to the cloth's knots, which are 8 k apart.
    expect(rest.near).toBeLessThan(12 * k);
  });

  it("is never in the cloth in most of a minute of storm: gusts, strokes over it, every click", () => {
    let [next, clicks] = [0.5, 0];
    const all = storm(s, 45, 5, (t, play, rng) => {
      if (t < next) return;
      const kind = rng();
      const [x, y] = [hat.x + (rng() - 0.6) * 160 * k, hat.y + rng() * 150 * k];
      if (kind < 0.3) play.click(((clicks++ % 3) + 1) as Go, x, y);
      else if (kind < 0.4) play.alone(clicks);
      else {
        const [from, to] = [{ x: x - 150 * k * (rng() - 0.3), y }, { x: x + 150 * k * (rng() - 0.3), y: y + 40 * k * (rng() - 0.5) }];
        play.stroke({ from, to, speed: 400 + 2600 * rng(), way: 150 * k });
      }
      next = t + (rng() < 0.5 ? 0.05 : 1.6 * rng());
    });
    expect(all.filter((a) => a.cuts > 0).map((a) => [a.t.toFixed(2), a.cuts])).toEqual([]);
    expect(Math.min(...all.map((a) => a.near))).toBeGreaterThan(0);
  }, 60_000);

  it("is never in the cloth in the gale alone, and hangs as before after it", () => {
    const all = storm(s, 14, 2, (t, play) => {
      if (Math.abs(t - 1) < 1 / 120) play.click(3, hat.x, hat.y);
    });
    expect(all.filter((a) => a.cuts > 0).map((a) => [a.t.toFixed(2), a.cuts])).toEqual([]);
    expect(all.at(-1)?.near).toBeCloseTo(all[0].near, 3);
  }, 30_000);
});
