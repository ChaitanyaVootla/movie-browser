import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { actOf, actOver, dryness, nextAlone, pullOf, SHEET, type Act } from "./acts";
import { depthAt, groundAt, yAt, type Flat } from "./flat";
import { atRest, enter, letGo, newLetter, NO_PULL, stepLetter, type Cue, type Letter, type LetterWorld } from "./letters";
import { layStones, sheetOf, stepStone, writeThings, THING } from "./matter";
import { parseForceLiftParams } from "./params";
import { labelShapes, packAtlas, sortPieces } from "./pieces";
import { liftAt, newRod, rodAtRest, stepRod } from "./rods";
import { layScene } from "./scene";

const flat: Flat = { width: 1440, base: 324, top: 308, depth: 92, horizon: 416, far: 124, foot: 474, from: 560, to: 690 };
const world: LetterWorld = { unit: 1, ground: (x) => groundAt(flat, x), minX: 6, maxX: 1434, minY: 70 };
const DT = 1 / 60;

function run(l: Letter, seconds: number, cues: Cue[] = []): number {
  for (let t = 0; t < seconds; t += DT) {
    stepLetter(l, DT, NO_PULL, null, world, (c) => cues.push(c));
    if (atRest(l)) return t;
  }
  return Infinity;
}

/** Eleven boxes on a line, a rule above them and a small word above that. */
function drawnLogo(w = 500, h = 145) {
  const alpha = new Uint8ClampedArray(w * h);
  const fill = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) alpha[y * w + x] = 255;
  };
  for (let i = 0; i < 11; i++) fill(i * 45 + 2, 61, i * 45 + 40, 144);
  fill(0, 44, 499, 47);
  fill(150, 0, 330, 20);
  return { alpha, w, h };
}

describe("the title taken apart", () => {
  const { alpha, w, h } = drawnLogo();
  const { labels, boxes } = labelShapes(alpha, w, h);
  const pieces = sortPieces(boxes, w, h);

  it("finds the big letters from left to right and what lies on them", () => {
    expect(pieces.map((p) => p.letter)).toEqual([...Array(11).fill(true), false, false]);
    expect(pieces[0].left).toBe(2);
    expect(pieces[11].top).toBeGreaterThan(pieces[12].top);
  });
  it("gives every piece its own cell", () => {
    const atlas = packAtlas(new Uint8ClampedArray(w * h * 4).fill(255), w, labels, pieces);
    expect(atlas.cells).toHaveLength(13);
    for (const [l, t, r, b] of atlas.cells) {
      expect(r).toBeGreaterThan(l);
      expect(b).toBeGreaterThan(t);
      expect(Math.max(r, b)).toBeLessThanOrEqual(1);
    }
  });
  it("leaves a logo without separate letters alone", () => {
    expect(sortPieces(labelShapes(new Uint8ClampedArray(w * h).fill(255), w, h).boxes, w, h)).toEqual([]);
  });
});

describe("the flat", () => {
  it("runs from the title's strip into the picture's mirror", () => {
    for (const x of [100, 620, 900]) for (const y of [340, 430, 500]) if (y > yAt(flat, x, 0.02) && y < yAt(flat, x, 1)) expect(yAt(flat, x, depthAt(flat, x, y))).toBeCloseTo(y, 1);
    expect(groundAt(flat, 100)).toBeCloseTo(flat.base, 0);
    expect(groundAt(flat, 1000)).toBeGreaterThan(flat.horizon);
  });
});

describe("a letter", () => {
  it("sticks to the water, tears free, hangs, and lands exactly at home", () => {
    const l = newLetter(300, 282, 22, 42, 0.4);
    const cues: Cue[] = [];
    for (let t = 0; t < 1.4; t += DT) stepLetter(l, DT, { ...NO_PULL, lift: 50, yaw: 0.3 }, null, world, (c) => cues.push(c));
    expect(l.y).toBeLessThan(-30);
    expect(run(l, 3, cues)).toBeLessThan(2);
    expect([l.x, l.y, l.yaw, l.roll]).toEqual([0, 0, 0, 0]);
    expect(cues.map((c) => c.kind)).toEqual(["free", "land"]);
  });
  it.each([
    ["dropped over the flat", 0, 0],
    ["flicked to the right", 1400, -300],
    ["flicked to the left", -1400, 200],
    ["thrown down", 500, 700],
  ])("is home within 2 s when %s", (_, vx, vy) => {
    for (const seed of [0.05, 0.5, 0.95]) {
      const l = newLetter(300, 282, 22, 42, seed);
      Object.assign(l, { x: 600, y: -90, vx, vy, yaw: 0.6, roll: 0.3 });
      enter(l, "held");
      letGo(l, world);
      let turned = 0;
      let readable = Infinity;
      for (let t = 0; t < 3 && !atRest(l); t += DT) {
        stepLetter(l, DT, NO_PULL, null, world, () => undefined);
        if (l.mode === "skim") turned = Math.max(turned, Math.abs(l.yaw));
        if (readable === Infinity && l.mode === "settle") readable = t;
      }
      expect(readable).toBeLessThan(2);
      expect(turned).toBeLessThan(1.1);
      expect([l.x, l.y]).toEqual([0, 0]);
    }
  });
  it("is carried with a lag and never leaves the hero", () => {
    const l = newLetter(300, 282, 22, 42, 0.5);
    enter(l, "held");
    stepLetter(l, DT, NO_PULL, { x: 2000, y: -400, tired: 0 }, world, () => undefined);
    expect(l.hx + l.x).toBeLessThan(420);
    for (let t = 0; t < 2; t += DT) stepLetter(l, DT, NO_PULL, { x: 2000, y: -400, tired: 0 }, world, () => undefined);
    expect(l.hx + l.x).toBeLessThanOrEqual(world.maxX - l.hw + 1);
    expect(l.hy + l.y - l.hh).toBeGreaterThanOrEqual(world.minY - 1);
  });
});

describe("the rules on the letters", () => {
  it("ride up on what rises under them and come back", () => {
    const r = newRod(50, 260);
    for (let t = 0; t < 1; t += DT) stepRod(r, [{ x: 200, need: 30 }], 1, DT);
    expect(liftAt(r, 200)).toBeGreaterThan(28);
    for (let t = 0; t < 2; t += DT) stepRod(r, [], 1, DT);
    expect(rodAtRest(r)).toBe(true);
    expect([r.a, r.b]).toEqual([0, 0]);
  });
});

describe("the goes", () => {
  it("are three different ones, and then again", () => {
    expect([1, 2, 3, 4].map(actOf)).toEqual(["wave", "gyre", "sheet", "wave"]);
  });
  it("all let go in the end, facing the visitor", () => {
    for (const kind of ["alone", "wave", "gyre", "sheet"] as const) {
      const a: Act = { kind, at: 10, i: 4, x: 260 };
      let end = 10;
      while (!actOver(a, end) && end < 30) end += 0.05;
      expect(end).toBeLessThan(16);
      for (let i = 0; i < 11; i++) expect(pullOf(a, end, i, 11, 1).lift).toBe(0);
    }
  });
  it("dries the bed only while the water is up", () => {
    const a: Act = { kind: "sheet", at: 0, i: 4, x: 260 };
    expect(dryness(a, 0)).toBe(0);
    expect(dryness(a, (SHEET.up + SHEET.drop) / 2)).toBeGreaterThan(0.8);
    expect(dryness(a, 5)).toBe(0);
    expect(dryness({ ...a, kind: "wave" }, 2)).toBe(0);
  });
  it("does not lift the same letter twice in a row", () => {
    const rng = createRng(7);
    const recent: number[] = [];
    for (let k = 0; k < 60; k++) {
      const i = nextAlone(rng, 11, recent);
      expect(recent).not.toContain(i);
      recent.push(i);
      if (recent.length > 3) recent.shift();
    }
  });
});

describe("stones and drops", () => {
  const ink = { left: 48, top: 179, width: 500, height: 145 };
  it("drop back to exactly where they lay", () => {
    const stones = layStones(flat, ink, 30, 1, false, createRng(3));
    expect(stones.length).toBeGreaterThan(12);
    let landed = 0;
    for (const s of stones) {
      const spot = [s.hx, s.ground];
      for (let t = 0; t < 1; t += DT) stepStone(s, DT, { x: s.hx + 30, up: 60 }, 1, () => undefined);
      expect(s.up).toBeGreaterThan(20);
      for (let t = 0; t < 3; t += DT) stepStone(s, DT, null, 1, () => landed++);
      expect([s.mode, s.x, s.up, s.ground]).toEqual(["rest", spot[0], 0, spot[1]]);
    }
    expect(landed).toBeGreaterThanOrEqual(stones.length);
  });
  it("never write past the buffer", () => {
    const stones = layStones(flat, ink, 30, 1, false, createRng(3));
    const out = new Float32Array(40 * THING);
    const { all, behind } = writeThings(stones, sheetOf(flat, ink, 300, 1, false, createRng(4)), out, 1);
    expect(all).toBeLessThanOrEqual(40);
    expect(behind).toBeLessThanOrEqual(all);
  });
});

describe("the scene", () => {
  it("keeps the title's water above the text under it", () => {
    const view = { x: 480, y: 0, scale: 0.75, crop: [0, 0, 1, 1] as [number, number, number, number] };
    const tagline = { left: 48, top: 356, width: 520, height: 24 };
    const s = layScene({ view, ink: { left: 48, top: 179, width: 500, height: 145 }, tall: 0.58, busy: [tagline], phone: false, width: 1440, height: 540 });
    expect(s.flat.base + s.room).toBeLessThan(tagline.top);
    expect(s.unit).toBeCloseTo(1, 1);
    expect(s.hide).toBe(true);
  });
  it("never draws the picture's water where there is no picture", () => {
    const view = { x: 768, y: 0, scale: 0.9, crop: [0, 0, 1, 1] as [number, number, number, number] };
    const s = layScene({ view, ink: { left: 48, top: 287, width: 500, height: 145 }, tall: 0.58, busy: [], phone: false, width: 1920, height: 648 });
    expect(s.flat.from).toBeGreaterThanOrEqual(view.x);
  });
  it("reads its params", () => {
    expect(parseForceLiftParams({ every: 4, height: 99 }).every).toBe(4);
    expect(parseForceLiftParams({ height: 99 }).height).toBeLessThan(3);
    expect(parseForceLiftParams(undefined)).toEqual({ every: 6, height: 1 });
  });
});
