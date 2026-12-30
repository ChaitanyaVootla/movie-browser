import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { cellsOf, centresOf, type Cell } from "./cells";
import { FORCES, HAND, SETTLE, STRIKE, SURGE } from "./field";
import { ABYSS, across, carries, clearLine, lightAt, project, restAt, shoreOf, solidAt, spotAt, type Measured } from "./layout";
import { groupsOf, shapesOf, type Part } from "./letters";
import { BASALT_DEFAULTS, parseBasaltParams } from "./params";
import { Play } from "./play";

const DESK: Measured = {
  width: 1440, height: 540, phone: false,
  photo: { left: 480, top: 0, width: 960, height: 540 },
  logo: { left: 48, top: 143, width: 500, height: 159 },
  rows: [{ left: 48, top: 334, width: 500, height: 46 }, { left: 48, top: 422, width: 312, height: 32 }],
};
const PHONE: Measured = {
  width: 390, height: 467, phone: true,
  photo: { left: 0, top: 0, width: 390, height: 219 },
  logo: { left: 69, top: 187, width: 252, height: 80 },
  rows: [{ left: 16, top: 279, width: 340, height: 40 }],
};
const PARTS: Part[] = [
  { left: 0, right: 120, low: 0, high: 90, stands: true, at: [0, 0, 1, 1] },
  { left: 130, right: 260, low: 0, high: 90, stands: true, at: [0, 0, 1, 1] },
  { left: 150, right: 240, low: 100, high: 140, stands: false, at: [0, 0, 1, 1] },
];

function columns(m: Measured): { shore: ReturnType<typeof shoreOf>; cells: Cell[] } {
  const shore = shoreOf(m, 1, 1);
  const work = cellsOf(centresOf(createRng(7), shore.size, shore.far, shore.near, (z) => across(shore, z)), shore.size, 0.9);
  for (;;) {
    const r = work.next();
    if (!r.done) continue;
    const near = r.value.map((c, i) => ({ c, i })).filter(({ c }) => c.corners.length > 2).sort((a, b) => b.c.z - a.c.z);
    const place = new Map(near.map(({ i }, k) => [i, k]));
    return { shore, cells: near.map(({ c }) => ({ ...c, beside: c.beside.map((j) => place.get(j) ?? -1) })) };
  }
}
const area = (p: [number, number][]) => Math.abs(p.reduce((s, [x, z], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * z, 0)) / 2;
/** How far a point lies inside a convex shape; negative outside. */
const deepIn = (p: [number, number][], [x, z]: [number, number]) => {
  const turn = Math.sign(p.reduce((s, [a, b], i) => s + a * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * b, 0));
  return Math.min(...p.map(([a, b], i) => {
    const [c, d] = p[(i + 1) % p.length];
    return (turn * ((c - a) * (z - b) - (d - b) * (x - a))) / Math.hypot(c - a, d - b);
  }));
};
const desk = columns(DESK);
const phone = columns(PHONE);
const playOn = (c: typeof desk) => new Play(c.shore, c.cells, PARTS, BASALT_DEFAULTS, createRng(3));
/** Runs until `s` seconds have gone by. */
const run = (p: Play, s: number, each?: () => void) => {
  for (let t = 0; t < s; t += 1 / 60) {
    p.step(1 / 60);
    each?.();
  }
};
/** A free column on the open field right of the title. */
const open = (p: Play) => p.columnAt(p.shore.logo.left + p.shore.logo.width + 96, p.shore.foot + 40);

describe("the columns", () => {
  it("have five to seven sides nearly all, and no two are alike", () => {
    const inner = desk.cells.filter((c) => c.beside.every((j) => j >= 0));
    const sides = inner.map((c) => c.corners.length);
    expect(sides.filter((n) => n >= 5 && n <= 7).length / sides.length).toBeGreaterThan(0.9);
    expect(new Set(sides).size).toBeGreaterThan(2);
    expect(Math.max(...sides)).toBeLessThanOrEqual(8);
    const sizes = inner.map((c) => area(c.corners));
    expect(Math.max(...sizes) / Math.min(...sizes)).toBeGreaterThan(1.5);
  });
  it("stand between each other with only thin gaps, and never overlap", () => {
    const { cells } = desk;
    const inner = cells.filter((c) => c.beside.every((j) => j >= 0));
    // No corner of a column lies in the one beside it.
    let within = 0;
    for (const c of inner) for (const j of c.beside) for (const p of cells[j].corners) if (deepIn(c.corners, p) > 0.5) within++;
    expect(within).toBe(0);
    const mean = inner.reduce((s, c) => s + area(c.corners), 0) / inner.length;
    const each = desk.shore.size ** 2 * 0.866;
    expect(mean / each).toBeGreaterThan(0.75);
    expect(mean / each).toBeLessThan(1);
  });
});

describe("the coast", () => {
  it("carries the letters on level stone at their feet", () => {
    for (const { shore, cells } of [desk, phone]) {
      const under = cells.filter((c) => carries(shore, c.x, c.z));
      expect(under.length).toBeGreaterThan(5);
      for (const c of under) expect(restAt(shore, c.x, c.z, 0.9, 0.1)).toBe(0);
      expect(project(shore.cam, 0, 0, 0).y).toBeCloseTo(shore.foot);
    }
  });
  it("never puts stone in front of him, at rest or raised", () => {
    const p = playOn(desk);
    const { shore } = desk;
    desk.cells.forEach((c, i) => {
      if (p.field.give[i] < 0.5) return;
      const at = project(shore.cam, c.x, p.field.rest[i] + p.field.most[i], c.z);
      if (at.x < shore.width) expect(at.y).toBeGreaterThan(clearLine(shore.photo, at.x) - 12);
    });
  });
  it("is dim behind the words, and gone in the still's mist and at the foot of the hero", () => {
    const s = desk.shore;
    expect(lightAt(s, 200, 350)).toBeCloseTo(0.1);
    expect(lightAt(s, 900, 420)).toBe(1);
    expect(solidAt(s, 700, 540)).toBe(0);
    expect(solidAt(s, 700, 440)).toBeGreaterThan(0.9);
    expect(solidAt(s, 1150, 120)).toBe(0);
  });
  it("finds the spot under a point again", () => {
    const { cam } = desk.shore;
    const p = project(cam, 140, -30, 120);
    const q = spotAt(cam, p.x, p.y, -30);
    expect(q?.x).toBeCloseTo(140);
    expect(q?.z).toBeCloseTo(120);
    expect(spotAt(cam, 300, cam.horizon - 20, 0)).toBeNull();
  });
});

describe("the weight", () => {
  it("creeps first, then slides, stops dead, and takes longer up than down", () => {
    const p = playOn(desk);
    const f = p.field;
    const i = open(p);
    f.plan(i, [[0, -200, STRIKE]]);
    run(p, 0.1);
    const crept = -f.y[i];
    let down = 0.1;
    let least = 0;
    let hit = 0;
    for (; down < 3 && !hit; down += 1 / 60) {
      p.step(1 / 60);
      hit = f.thuds.find((t) => t.i === i)?.speed ?? 0;
    }
    expect(crept).toBeLessThan(12);
    // At full speed in one picture, still in the next.
    expect(hit).toBeGreaterThan(200);
    expect(f.v[i]).toBe(0);
    const lies = f.y[i];
    run(p, 0.5);
    expect(Math.abs(f.y[i] - lies)).toBeLessThan(8);
    f.plan(i, [[0, 0, SETTLE]]);
    let up = 0;
    for (; up < 12 && f.y[i] < -0.2; up += 1 / 60) {
      p.step(1 / 60);
      least = Math.max(least, f.y[i]);
    }
    expect(up).toBeGreaterThan(down * 3);
    // It never shoots past its place.
    expect(least).toBeLessThanOrEqual(0);
  });
  it("drags its neighbours along a little", () => {
    const p = playOn(desk);
    const f = p.field;
    const i = open(p);
    f.plan(i, [[0, -160, HAND]]);
    run(p, 2);
    const beside = desk.cells[i].beside.filter((j) => j >= 0 && f.give[j] > 0.5);
    expect(beside.length).toBeGreaterThan(2);
    for (const j of beside) {
      expect(f.y[j]).toBeLessThan(-10);
      expect(f.y[j]).toBeGreaterThan(-60);
    }
  });
  it("has no force that rises faster than it falls, but the great surge", () => {
    FORCES.forEach((f, k) => {
      if (k !== SURGE && f.down > 200) expect(f.up).toBeLessThan(f.down);
    });
  });
});

describe("what one can do", () => {
  it("goes from the blow to the crown to the throne, and round again", () => {
    const p = playOn(desk);
    const { shore } = desk;
    const [x, y] = [shore.logo.left + shore.logo.width + 96, shore.foot + 40];
    run(p, 0.2);
    for (const next of [1, 2, 0]) {
      expect(p.click(x, y)).toBe(true);
      expect(p.go).toBe(next);
      run(p, 14);
    }
    expect(p.click(200, 350)).toBe(false);
  });
  it("answers a tap anywhere on the stone of a phone, but not on his picture", () => {
    const p = playOn(phone);
    const { shore } = phone;
    run(p, 0.2);
    expect(p.over(shore.width * 0.5, shore.rows[0].top + 20)).toBe(true);
    expect(p.over(shore.width * 0.75, 100)).toBe(false);
    expect(p.click(shore.width * 0.93, shore.foot + 6)).toBe(true);
  });
  it("lets everything sink but the title's own stone, and comes to rest again", () => {
    const p = playOn(desk);
    const f = p.field;
    p.throne(open(p));
    const free = desk.cells.map((_, i) => i).filter((i) => f.give[i] > 0.5);
    let gone = 0;
    let still = 0;
    run(p, 4, () => {
      const share = free.filter((i) => f.y[i] < -200).length / free.length;
      gone = Math.max(gone, share);
      if (share > 0.97) still += 1 / 60;
    });
    expect(gone).toBeGreaterThan(0.97);
    expect(still).toBeGreaterThan(0.3);
    expect(Math.min(...f.y)).toBeGreaterThanOrEqual(-ABYSS - 1);
    run(p, 20);
    expect(free.every((i) => Math.abs(f.y[i]) < 80)).toBe(true);
  });
  it.each([["desk", desk], ["phone", phone]] as const)("moves the letters by a few pixels at most: %s", (_, c) => {
    const p = playOn(c);
    let most = 0;
    const watch = () => p.rides.forEach((r, i) => (most = i % 2 ? most : Math.max(most, Math.abs(r))));
    p.blow(open(p), 1);
    run(p, 4, watch);
    p.crown(open(p));
    run(p, 6, watch);
    p.throne(open(p));
    run(p, 12, watch);
    expect(most).toBeGreaterThan(0.5);
    expect(most).toBeLessThanOrEqual(7);
  });
  it("closes the trough behind the hand, and falls asleep", () => {
    const p = new Play(desk.shore, desk.cells, PARTS, { ...BASALT_DEFAULTS, first: 20 }, createRng(3));
    const { shore } = desk;
    const [x, y] = [shore.logo.left + shore.logo.width + 60, shore.foot + 90];
    expect(p.press(x, y)).toBe(true);
    for (let i = 0; i < 60; i++) {
      p.drag(x + i * 4, y);
      p.step(1 / 60);
    }
    expect(Math.min(...p.field.y)).toBeLessThan(-40);
    p.release();
    p.leave();
    run(p, 9);
    expect(p.creeping).toBe(false);
    expect(p.lively).toBe(false);
  });
});

describe("the letters", () => {
  it("come apart into shapes, and small ones join a large one", () => {
    const [w, h] = [40, 20];
    const alpha = new Uint8Array(w * h);
    const fill = (x0: number, y0: number, x1: number, y1: number) => {
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) alpha[y * w + x] = 255;
    };
    fill(2, 4, 12, 18);
    fill(20, 4, 32, 18);
    fill(33, 16, 34, 17);
    const { boxes } = shapesOf(alpha, w, h);
    expect(boxes).toHaveLength(3);
    const g = groupsOf(boxes, w, h);
    expect(g.sole).toBe(18);
    expect(g.of[2]).toBe(g.of[1]);
    expect(g.of[0]).not.toBe(g.of[1]);
  });
});

describe("params", () => {
  it("are clamped, and junk falls back", () => {
    expect(parseBasaltParams({})).toEqual(BASALT_DEFAULTS);
    expect(parseBasaltParams({ size: 99, every: 0 })).toMatchObject({ size: 1.5, every: 4 });
  });
});
