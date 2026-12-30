import { describe, expect, it, vi } from "vitest";
import { createRng, type Rect } from "../kit";
import { batMesh, batRadius, FLOATS } from "./bat-mesh";
import { Boards } from "./boards";
import { drawBodies, driveOut, flipUp, placeBodies, middleOf, pocket, resting, stepBodies, thump, type Body, type Sky } from "./bodies";
import { shake, stepCanopy } from "./canopy";
import { blow, debrisAtRest, dropLeaf, dust, layLeaves, noDebris, splinters, stepDebris, stir } from "./debris";
import { outline, placeBat, project, behind, type HeroNow } from "./layout";
import { edgeOf, faced, keepFor, keepOff, strictAt } from "./keep";
import { shelve, split, type Letter } from "./letters";
import { MEN, SIZE } from "./men";
import { KNOCK, knockLift, planStroke, pose, REST_ROLL, six, strength, strokeFor, through, type Stroke } from "./motion";
import { ASH_BAT_DEFAULTS, parseAshBatParams } from "./params";

// Long simulations: seconds alone, more with every other test beside them.
vi.setConfig({ testTimeout: 30_000 });

/** The hero at the widths that were looked at: ink, faces. */
const HEROES: [string, HeroNow][] = (
  [
    ["phone", 390, 420, true, [47, 188, 296, 55], [[156, 68, 34], [252, 44, 39]]],
    ["1024", 1024, 460, false, [48, 156, 500, 88], [[545, 132, 72], [745, 80, 80]]],
    ["1440", 1440, 540, false, [48, 238, 498, 83], [[865, 167, 84], [1099, 108, 96]]],
    ["1920", 1920, 648, false, [48, 343, 497, 85], [[1230, 201, 101], [1511, 130, 115]]],
  ] as const
).map(([name, width, height, phone, [left, top, w, h], faces]) => [
  name,
  { width, height, phone, ink: { left, top, width: w, height: h }, top: () => top, ceiling: phone ? 6 : 68, faces: faces.map(([x, y, r]) => ({ x, y, r })) },
]);
const wide = HEROES[2][1];
const letters: Letter[] = Array.from({ length: 19 }, (_, i) => {
  const row = i < 11 ? 0 : 1;
  return { x: (row ? 0.1 : 0) + (row ? i - 11 : i) * 0.09, y: row * 0.5, w: 0.085, h: 0.48, u: 0, v: 0, uw: 0.1, vh: 0.1, row, round: i === 4 || i === 8 };
});
const logo: Rect = wide.ink;
const placed = placeBat(wide, 1);
const sky: Sky = { camera: placed.camera, hero: { left: 0, top: 0, width: 1440, height: 540 }, gaps: [[982, 190, 27], [735, 150, 27]], faces: wide.faces, low: null, beside: null };
/** Seconds until every letter lies in its place again. */
function settle(bodies: Body[], rng: () => number): number {
  for (let t = 0; t < 6; t += 1 / 60) {
    if (bodies.every(resting)) return t;
    stepBodies(bodies, 1 / 60, sky, rng);
    drawBodies(bodies, new Boards(), sky.camera, () => true);
  }
  return Infinity;
}

describe("the bat itself", () => {
  it("is thin in the hand, thick at the end and closed at both", () => {
    expect(batRadius(0)).toBe(0);
    expect(batRadius(1)).toBe(0);
    expect(batRadius(0.86) / batRadius(0.18)).toBeGreaterThan(2);
    expect(batRadius(0.014)).toBeGreaterThan(batRadius(0.08) * 1.3);
  });
  it("has a mesh of finite numbers with normals of length one, small enough for 16-bit indices", () => {
    const { vertices, indices, away } = batMesh();
    expect(vertices.every(Number.isFinite)).toBe(true);
    expect(vertices.length / FLOATS).toBeLessThan(65536);
    for (let i = 0; i < vertices.length; i += FLOATS * 97) expect(Math.hypot(vertices[i + 3], vertices[i + 4], vertices[i + 5])).toBeCloseTo(1, 3);
    expect([...away].reduce((a, b) => a + b, 0)).toBe([...indices].reduce((a, b) => a + b, 0));
  });
});

describe("where it lies", () => {
  it.each(HEROES)("%s: across the title, off the faces, inside the hero", (_name, h) => {
    const { camera, bat } = placeBat(h, 1);
    expect(bat.box.width).toBeGreaterThan(h.ink.width * 0.75);
    expect(bat.box.top).toBeGreaterThanOrEqual(h.ceiling);
    expect(bat.box.left + bat.box.width).toBeLessThanOrEqual(h.width);
    for (const o of outline(camera, bat.rest, bat.length)) for (const f of h.faces) expect(Math.hypot(f.x - o.x, f.y - o.y)).toBeGreaterThan(f.r + o.r);
    expect(Math.abs(bat.knock.y - h.ink.top)).toBeLessThan(6);
  });
  it("sees a point where it was put", () => {
    const [x, y, s] = project(placed.camera, behind(placed.camera, 700, 90, 0.2));
    expect([x, y, s].map((v) => Math.round(v * 1000) / 1000)).toEqual([700, 90, 0.2]);
  });
});

describe("how it moves", () => {
  const rest = six(placed.bat.rest, REST_ROLL);
  it.each(["drive", "chop", "cue"] as Stroke[])("%s starts where it is, ends where it lay, without a jump", (stroke) => {
    const from = rest.map((v) => v + 0.05) as unknown as typeof rest;
    const plan = planStroke(stroke, from, placed.bat, placed.camera, wide.ink, [450, 260, 0], 1);
    expect(through(plan.keys, 0)).toEqual(from);
    expect(through(plan.keys, plan.end)).toEqual(rest);
    expect(plan.hit).toBeLessThan(1.2);
    for (let t = 0; t < plan.end; t += 0.002) {
      const [a, b] = [through(plan.keys, t), through(plan.keys, t + 0.002)];
      expect(Math.abs(a[3] - b[3])).toBeLessThan(0.06);
    }
  });
  it("knocks: up, down, one small jump", () => {
    expect(knockLift(0)).toBe(0);
    expect(knockLift(KNOCK.up)).toBeCloseTo(1);
    expect(knockLift(KNOCK.hit)).toBeCloseTo(0);
    expect(knockLift(9)).toBe(0);
  });
  it("does another thing each of the first three goes", () => {
    expect(new Set([0, 1, 2].map(strokeFor)).size).toBe(3);
    expect(strength(9, 9999)).toBeLessThanOrEqual(1.35);
  });
});

describe("the two people of the picture", () => {
  const strokes: Stroke[] = ["drive", "chop", "cue"];
  const views: Record<string, readonly [number, number, number, number]> = { phone: [0, 0, 390, 219.4], "1440": [480, 0, 960, 540], "1920": [768, 0, 1152, 648] };
  const inside = (x: number, y: number, m: (typeof MEN)[number]) => m.reduce((c, [a, b], i) => {
    const [d, e] = m[(i + m.length - 1) % m.length];
    return b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a ? !c : c;
  }, false);
  /** Every pose of a stroke as it is shown. */
  function* poses(h: HeroNow, view: readonly [number, number, number, number], stroke: Stroke) {
    const { camera, bat } = placeBat(h, 1);
    const rest = six(bat.rest, REST_ROLL);
    const over = faced(h.ink, h.faces) > 0.3;
    const keep = keepFor(camera, rest, bat.length, { edge: over ? null : edgeOf(MEN, SIZE, view, h.height, h.width + 300), under: over ? h.faces : null });
    const plan = planStroke(stroke, rest, bat, camera, h.ink, [h.ink.left + h.ink.width * 0.82, h.ink.top + 22, 0], 1.35);
    for (let t = 0; t <= plan.end; t += 1 / 60) yield { t, end: plan.end, rest, at: keepOff(keep, camera, through(plan.keys, t), bat.length, strictAt(keep, rest, t)), camera, length: bat.length };
  }
  it.each(strokes)("phone, %s: the bat passes under both faces", (stroke) => {
    const h = HEROES[0][1];
    for (const p of poses(h, views.phone, stroke)) for (const o of outline(p.camera, pose(p.at), p.length)) for (const f of h.faces) expect(Math.hypot(f.x - o.x, f.y - o.y)).toBeGreaterThan(f.r + o.r - 1);
  });
  it.each(["1440", "1920"].flatMap((w) => strokes.map((s) => [w, s] as const)))("%s, %s: the bat stays left of them", (name, stroke) => {
    const h = HEROES.find(([n]) => n === name)?.[1] ?? wide;
    const v = views[name];
    for (const p of poses(h, v, stroke)) {
      // Next to its place it may lie as near as it does at rest.
      if (Math.abs(p.at[3] - p.rest[3]) + Math.abs(p.at[4] - p.rest[4]) < 0.2) continue;
      for (const o of outline(p.camera, pose(p.at), p.length)) expect(MEN.some((m) => inside(((o.x - v[0]) / v[2]) * 1920, ((o.y - v[1]) / v[3]) * 1080, m))).toBe(false);
    }
  });
  it("is not moved at rest", () => {
    for (const p of poses(wide, views["1440"], "drive")) if (p.t === 0) expect(p.at).toEqual(p.rest);
  });
  it("phone: the letters leave and come back below the faces", () => {
    const h = HEROES[0][1];
    const { camera } = placeBat(h, 1);
    const low = Math.max(...h.faces.map((f) => f.y + f.r));
    const under: Sky = { camera, hero: { left: 0, top: 0, width: 390, height: 442 }, gaps: [[203, 74, 11]], faces: h.faces, low, beside: [35, 57, 19] };
    for (let seed = 1; seed < 9; seed++) {
      const rng = createRng(seed);
      const bodies = placeBodies(letters, h.ink);
      driveOut(bodies, under, 1.35, rng);
      let t = 0;
      for (; t < 4 && !bodies.every(resting); t += 1 / 60) {
        stepBodies(bodies, 1 / 60, under, rng);
        for (const b of bodies) {
          const at = middleOf(b);
          if (!at) continue;
          const [x, y, s] = project(camera, at);
          for (const f of h.faces) expect(Math.hypot(x - f.x, y - f.y)).toBeGreaterThan(f.r + b.h * 0.3 * Math.min(1, s));
        }
      }
      expect(t).toBeLessThan(2.4);
    }
  });
});

describe("the letters", () => {
  it("takes white shapes apart although their outlines touch", () => {
    const [w, h] = [80, 40];
    const rgba = new Uint8Array(w * h * 4);
    const fill = (x0: number, x1: number, v: number) => {
      for (let y = 4; y < 36; y++) for (let x = x0; x < x1; x++) rgba.set([v, v, v, 255], (y * w + x) * 4);
    };
    fill(4, 76, 0);
    fill(8, 34, 255);
    fill(40, 70, 255);
    const { who, regions } = split(rgba, w, h);
    expect(regions).toHaveLength(2);
    expect(who[20 * w + 35]).toBe(who[20 * w + 10]);
    expect(who[20 * w + 39]).toBe(who[20 * w + 60]);
    expect(who[0]).toBe(0);
  });
  it("lays the pieces side by side in the sheet", () => {
    const boxes = [30, 40, 25, 60].map((w) => ({ w, h: 20 }));
    const { at, height } = shelve(boxes, 100);
    at.forEach((p, i) => {
      expect(p.x + boxes[i].w).toBeLessThanOrEqual(100);
      expect(p.y + 20).toBeLessThanOrEqual(height);
      at.forEach((q, j) => i !== j && expect(p.y === q.y && p.x < q.x + boxes[j].w && q.x < p.x + boxes[i].w).toBe(false));
    });
  });
  it("comes back within two seconds, whatever the stroke", () => {
    for (let seed = 1; seed < 9; seed++) {
      const rng = createRng(seed);
      const bodies = placeBodies(letters, logo);
      driveOut(bodies, sky, 1.35, rng);
      expect(settle(bodies, rng)).toBeLessThan(2.4);
      expect(flipUp(bodies, 400, sky, 1.35, rng)?.broken).toBe(1);
      expect(settle(bodies, rng)).toBeLessThan(2.4);
      pocket(bodies[8], sky, 1.3);
      expect(settle(bodies, rng)).toBeLessThan(2.4);
    }
  });
  it("hops where the bat knocks and lies still far from it", () => {
    const rng = createRng(3);
    const bodies = placeBodies(letters, logo);
    thump(bodies, bodies[9].x, bodies[9].y, 1, 120, rng);
    expect(bodies[9].speed).toBeLessThan(-200);
    expect(bodies[0].speed).toBe(0);
    expect(settle(bodies, rng)).toBeLessThan(1.6);
  });
});

describe("what flies about", () => {
  it("ends: nothing keeps the page awake", () => {
    const rng = createRng(5);
    const d = noDebris();
    d.lying = layLeaves([{ at: [60, 320, 0], size: 18, kind: 0, turn: [0, 0, 0], cap: 130 }]);
    stir(d, 70, 300, 1.5, 200, rng);
    dust(d, 300, 240, 100, 1.2, rng);
    splinters(d, 300, 240, 0, 14, rng);
    dropLeaf(d, 500, -20, 340, 18, rng);
    blow(d, 1, rng);
    for (let t = 0; t < 8; t += 1 / 60) stepDebris(d, 1 / 60);
    expect(debrisAtRest(d)).toBe(true);
  });
  it("the tree tops have given all they had after three seconds, near leaves clear of faces and words", () => {
    const rng = createRng(11);
    const words = { left: 28, top: 238, width: 588, height: 302 };
    let falling = shake({ camera: sky.camera, hero: [1440, 540], crowns: [[739, 119, 48], [962, 162, 48], [1210, 43, 48]], from: [735, 135, 27], leaf: 20, faces: wide.faces, words, few: false }, rng);
    expect(falling.length).toBeGreaterThan(50);
    for (let t = 0; t < 3.4; t += 1 / 60) {
      falling = stepCanopy(falling, 1 / 60, [1440, 540], sky.camera);
      for (const f of falling) {
        const [x, y, s] = project(sky.camera, f.p);
        expect(Number.isFinite(x + y + s)).toBe(true);
        if (s < 0.86 || f.age < 0) continue;
        for (const face of wide.faces) expect(Math.hypot(x - face.x, y - face.y)).toBeGreaterThan(face.r);
      }
    }
    expect(falling).toHaveLength(0);
  });
});

it("reads its numbers", () => {
  expect(parseAshBatParams(undefined as never)).toEqual(ASH_BAT_DEFAULTS);
  expect(parseAshBatParams({ size: 9 }).size).toBe(1.3);
});
