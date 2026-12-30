import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { cutPieces, LAST_TO_LEAVE } from "./cape";
import { createFlock } from "./flock";
import { STRIDE } from "./gl-swarm";
import { BEAT_ROWS, buildMesh, outline, packNormal, ROWS } from "./mesh";
import { BAT_SWARM_DEFAULTS, parseBatSwarmParams } from "./params";
import { ceilingHolds, findHolds, plainHolds } from "./perch";
import { fillIn } from "./photo";
import { CAPE, FACE, insideShape, PAINTED } from "./picture";
import { RUSH, rushAt, rushDark } from "./rush";
import type { V3 } from "./skeleton";
import { funnelOf, type World } from "./world";

const HOLD = { length: 46, least: 26, below: 34, apart: 27, count: 9 };

function world(over: Partial<World> = {}): World {
  const pieces = cutPieces(120, createRng(3), (u, v) => insideShape(CAPE, u, v));
  return {
    width: 1440,
    height: 540,
    phone: false,
    eye: [443, 270, 1000],
    k: 1,
    title: { left: 48, top: 292, width: 502, height: 33 },
    painted: PAINTED.map((b) => ({ x: 480 + b.u * 960, y: b.v * 540, size: b.span * 960, nose: b.nose })),
    pieces: pieces.map((b) => ({ x: 480 + b.u * 960, y: b.v * 540, size: 24, leaves: b.leaves })),
    holds: Array.from({ length: 9 }, (_, i) => ({ x: 70 + i * 50, y: 322, length: 44 })),
    roost: 7,
    words: { left: 48, top: 356, width: 562, height: 152 },
    controls: { left: 48, top: 422, width: 314, height: 86 },
    rush: { sky: [1219, 100], gap: [929, 227], tube: 207, ball: 72 },
    ...over,
  };
}
/** Runs it at 60 fps and checks on the way that nothing blows up. */
function play(flock: ReturnType<typeof createFlock>, from: number, seconds: number, each?: (t: number) => void): number {
  const out = new Float32Array(flock.capacity * STRIDE);
  let t = from;
  for (let i = 0; i < seconds * 60; i++) {
    t += 1 / 60;
    each?.(t);
    flock.step(t, 1 / 60);
    const c = flock.fill(out);
    const used = (c.shadows + c.sharp + c.near) * STRIDE;
    expect(used).toBeLessThanOrEqual(out.length);
    if (i % 20 === 0) for (let j = 0; j < used; j++) if (!Number.isFinite(out[j])) throw new Error(`not a number at ${t}`);
  }
  return t;
}

describe("the bat", () => {
  const mesh = buildMesh();
  it("has a table of finite points no longer than its wing", () => {
    expect(mesh.table.length).toBe(ROWS * mesh.points * 4);
    for (let i = 0; i < mesh.table.length; i += 4) {
      const l = Math.hypot(mesh.table[i], mesh.table[i + 1], mesh.table[i + 2]);
      expect(l).toBeLessThan(1.3);
      expect(Number.isFinite(mesh.table[i + 3])).toBe(true);
    }
    expect(Math.max(...mesh.index)).toBeLessThan(mesh.cornerCount);
  });
  it("beats in a loop and folds up small", () => {
    const reach = (row: number) => Math.max(...Array.from({ length: mesh.points }, (_, i) => Math.abs(mesh.table[(row * mesh.points + i) * 4])));
    expect(Math.abs(reach(0) - reach(BEAT_ROWS - 1))).toBeLessThan(0.15);
    expect(reach(ROWS - 1)).toBeLessThan(0.45 * reach(8));
  });
  it("packs every normal into one finite number", () => {
    const seen = new Set([packNormal([0, 0, 1]), packNormal([1, 0, 0]), packNormal([0, 1, 0]), packNormal([0, 0, -1])]);
    expect(seen.size).toBe(4);
    seen.forEach((v) => expect(Number.isFinite(v)).toBe(true));
  });
  it("has the same outline on both sides", () => {
    const shape = outline();
    for (const [x, y] of shape) expect(shape.some(([a, b]) => Math.abs(a + x) < 1e-6 && Math.abs(b - y) < 1e-6)).toBe(true);
  });
});

describe("places to hang", () => {
  /** A stem at x 10-15 and a box at x 60-90, 32 px high. */
  const [w, h] = [120, 32];
  const alpha = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x >= 10 && x < 16) || (x >= 60 && x < 90)) alpha[y * w + x] = 255;

  it("prefers the foot of a stem to a long bar", () => {
    const [first] = findHolds(alpha, w, h, HOLD);
    expect(first.x).toBeGreaterThanOrEqual(10);
    expect(first.x).toBeLessThan(16);
    expect(first.y + first.length).toBeLessThanOrEqual(h + HOLD.below + first.length * 0.2 + 1);
  });
  it("keeps them apart and gives up without room", () => {
    const holds = findHolds(alpha, w, h, HOLD);
    holds.forEach((a, i) => holds.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(HOLD.apart)));
    expect(findHolds(alpha, w, h, { ...HOLD, below: 0 })).toEqual([]);
    expect(plainHolds(500, 40, { ...HOLD, below: 10 })).toEqual([]);
    expect(plainHolds(500, 40, HOLD)).toHaveLength(9);
  });
  it("hangs them beside his head on a phone", () => {
    for (const p of ceilingHolds(390, 140)) expect(p.x).toBeLessThan(140);
  });
});

describe("the photo", () => {
  it("fills what is missing from what is round it", () => {
    const weight = new Float32Array(64).fill(1);
    const rgb = new Float32Array(64 * 3).fill(100);
    weight[27] = weight[28] = 0;
    rgb.fill(0, 27 * 3, 29 * 3);
    const out = fillIn(rgb, weight, 8, 8);
    for (const v of out) expect(v).toBeCloseTo(100, 1);
  });
  it("cuts the cape in order, inside its outline, away from the face", () => {
    const pieces = cutPieces(200, createRng(1), (u, v) => insideShape(CAPE, u, v));
    expect(pieces).toHaveLength(200);
    pieces.forEach((p, i) => {
      if (i) expect(p.leaves).toBeGreaterThanOrEqual(pieces[i - 1].leaves);
      expect(p.leaves).toBeLessThanOrEqual(LAST_TO_LEAVE);
      expect(Math.hypot((p.u - FACE[0]) / FACE[2], (p.v - FACE[1]) / FACE[3])).toBeGreaterThan(1);
    });
  });
});

describe("the flock", () => {
  it("starts with a full roost, asleep", () => {
    const flock = createFlock(world(), 1);
    expect(flock.hanging()).toBe(7);
    expect(flock.flying()).toBe(0);
    expect(flock.step(1, 1 / 60)).toBe(false);
  });
  it.each([false, true])("comes back after the cave and closes the cape (rush: %s)", (rush) => {
    const flock = createFlock(world(), 5);
    let whole = 0;
    let most = 0;
    expect(flock.cave(10, rush)).toBe(true);
    expect(flock.cave(10.1, rush)).toBe(false);
    play(flock, 10, 13, () => {
      whole = Math.max(whole, flock.cape.whole);
      most = Math.max(most, flock.flying());
    });
    expect(most).toBeGreaterThan(120);
    expect(whole).toBe(1);
    expect(flock.cape).toEqual({ gone: 0, whole: 0 });
    expect(flock.playing()).toBe(false);
    expect(flock.flying()).toBe(0);
    expect(flock.hanging()).toBe(7);
  });
  it("gathers round a held hand, bursts, and goes home", () => {
    const flock = createFlock(world(), 9);
    const hand = { x: 400, y: 170, vx: 0, vy: 0, behind: false };
    flock.gather(hand, 5);
    let t = play(flock, 5, 2, (now) => flock.lead(hand, now, 0, 0));
    expect(flock.followers).toBeGreaterThan(40);
    expect(Math.hypot(flock.middle.x - hand.x, flock.middle.y - hand.y)).toBeLessThan(120);
    flock.burst({ ...hand, vx: 900 }, t);
    expect(flock.flash.x).toBeGreaterThan(hand.x);
    flock.leave();
    t = play(flock, t, 9);
    expect(flock.flying()).toBe(0);
    expect(flock.cape.gone).toBe(0);
  });
  it("only answers a hand that is near, and a still picture stays off the words", () => {
    const flock = createFlock(world(), 2);
    expect(flock.lead({ x: 1300, y: 40, vx: 0, vy: 0, behind: false }, 1, 20, 150)).toBe(false);
    expect(flock.lead({ x: 80, y: 320, vx: 0, vy: 0, behind: false }, 1, 20, 150)).toBe(true);
    flock.clear([{ left: 0, top: 0, width: 1440, height: 540 }], 400);
    expect(flock.flying()).toBe(0);
  });
  it("comes at the lens all round the gap, in one short night", () => {
    const { rush } = world();
    const out: V3 = [0, 0, 0];
    const seats = Array.from({ length: 200 }, (_, i) => ({ spin: i * 2.4, ring: (i % 20) / 19, lane: ((i * 7) % 21) / 10 - 1 }));
    // Far off it is small and over the cloud behind him.
    for (const seat of seats) {
      expect(rushAt(rush, seat, 1.5, out)).toBe(true);
      expect(Math.hypot(out[0] - rush.sky[0], out[1] - rush.sky[1])).toBeLessThan(260);
      expect(out[2]).toBeGreaterThan(3000);
    }
    // Close by none is in the gap.
    for (const seat of seats) if (rushAt(rush, seat, RUSH.pass - 0.05, out) && out[2] < 900) expect(Math.hypot((out[0] - rush.gap[0]) / 1.3, out[1] - rush.gap[1])).toBeGreaterThan(80);
    expect(seats.some((seat) => rushAt(rush, seat, RUSH.back, out))).toBe(false);
    expect(rushDark(RUSH.pass)).toBe(1);
    expect(rushDark(RUSH.pass + 0.5)).toBe(0);
  });
  it.each([false, true])("keeps the words clear in the shows (rush: %s)", (rush) => {
    const W = world();
    const flock = createFlock(W, 11);
    flock.cave(10, rush);
    const o = new Float32Array(flock.capacity * STRIDE);
    let [t, most] = [10, 0];
    for (let i = 0; i < 60 * 9; i++) {
      t += 1 / 60;
      flock.step(t, 1 / 60);
      const c = flock.fill(o);
      if (rush && Math.abs(t - 10 - RUSH.pass) < 0.4) continue;
      let over = 0;
      for (let j = c.shadows; j < c.shadows + c.sharp + c.near; j++) {
        const [x, y, z, a] = [o[j * STRIDE], o[j * STRIDE + 1], o[j * STRIDE + 2], o[j * STRIDE + 11]];
        const w = (1000 - z) / 1000;
        const [sx, sy] = [W.eye[0] + (x - W.eye[0]) / w, W.eye[1] + (y - W.eye[1]) / w];
        if (a > 0.3 && sx > 48 && sx < 362 && sy > 422 && sy < 508) over++;
      }
      most = Math.max(most, over);
    }
    expect(most).toBe(0);
  });
  it("stands the funnel on the letters", () => {
    for (const W of [world(), world({ phone: true, width: 390, height: 404, title: { left: 39, top: 187, width: 312, height: 17 } })]) {
      const f = funnelOf(W);
      expect(f.y + f.tall).toBeLessThan(W.title.top);
      expect(f.x - f.wide).toBeGreaterThanOrEqual(-1);
    }
  });
});

it("clamps its settings", () => {
  expect(parseBatSwarmParams({})).toEqual(BAT_SWARM_DEFAULTS);
  expect(parseBatSwarmParams({ swarm: 9000, size: 0 })).toMatchObject({ swarm: 360, size: 0.6 });
});
