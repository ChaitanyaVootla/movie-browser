import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { KNITWORK_DEFAULTS, parseKnitworkParams } from "./params";
import { Play } from "./play";
import { cutLetters, deep, faceOf, FINE, spansAt, TITLE } from "./shape";
import { stageOf } from "./stage";
import { orderFrom, pathOf, patternOf, pieceOf, rampOf, type Piece } from "./stitches";
import { LINK, Thread } from "./thread";

/** A word of our own for the tests: a bar, a ring and a bar. */
const W = TITLE * FINE;
const H = 100 * FINE;
function word(): Float32Array {
  const face = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const [ux, uy] = [x / FINE, y / FINE];
      const ring = Math.hypot(ux - 250, uy - 50);
      const bar = uy > 6 && uy < 94 && ((ux > 60 && ux < 96) || (ux > 400 && ux < 436));
      face[y * W + x] = bar || (ring < 42 && ring > 20) ? 1 : 0;
    }
  }
  return face;
}
const pieces: Piece[] = cutLetters(word(), W, H).map((cut) => pieceOf(cut()));
const ROOM = { left: -32, right: 990, deep: 17, up: -120 };
const DT = 1 / 60;
const play = (seed = 3) => new Play(pieces, ROOM, 1, createRng(seed));
const run = (p: Play, seconds: number) => {
  for (let t = 0; t < seconds; t += DT) p.step(DT);
};
/** Seconds until nothing moves any more. */
const rest = (p: Play, most = 20) => {
  let t = 0;
  while (p.lively && t < most) {
    p.step(DT);
    t += DT;
  }
  return t;
};
/** Stitches that are (nearly) undone on the screen, not only in the books. */
const isOpen = (p: Play) => [...p.open].filter((v) => v > 0.5).length;

describe("the letters", () => {
  it("cuts the word into its letters, left to right", () => {
    expect(pieces).toHaveLength(3);
    // The grid is half a unit fine.
    expect(Math.abs(pieces[0].letter.left - 60)).toBeLessThanOrEqual(1);
    expect(Math.abs(pieces[1].letter.right - 292)).toBeLessThanOrEqual(1);
    expect(deep(pieces[1].letter, 250, 50)).toBeLessThan(0);
    expect(deep(pieces[0].letter, 78, 50)).toBeGreaterThan(10);
    expect(spansAt(pieces[1].letter, 50, 2)).toHaveLength(2);
  });
  it("reads the green face of the logo and leaves its violet edge out", () => {
    const face = faceOf([120, 210, 70, 255, 90, 40, 140, 255, 120, 210, 70, 0]);
    expect(face[0]).toBeGreaterThan(0.9);
    expect(face[1]).toBe(0);
    expect(face[2]).toBe(0);
  });
  it("fills every letter with stitches that stand in the wool", () => {
    for (const p of pieces) {
      expect(p.count).toBeGreaterThan(60);
      for (let i = 0; i < p.count; i++) expect(deep(p.letter, p.x[i], p.y[i])).toBeGreaterThan(-3);
    }
  });
});

describe("the yarn's way", () => {
  it("passes every stitch once, a letter at a time, from its top row down", () => {
    const steps = pathOf(pieces, orderFrom(2, 3));
    expect(steps).toHaveLength(pieces.reduce((n, p) => n + p.count, 0));
    expect(new Set(steps.map((s) => `${s.piece}/${s.at}`)).size).toBe(steps.length);
    expect(steps[0].piece).toBe(2);
    const last = pieces[2].count;
    expect(pieces[2].y[steps[0].at]).toBeLessThan(pieces[2].y[steps[last - 1].at]);
    for (let i = 1; i < steps.length; i++) expect(steps[i].when).toBeGreaterThanOrEqual(steps[i - 1].when);
  });
  it("starts at the letter that is pulled, then the ones before it", () => {
    expect(orderFrom(1, 4)).toEqual([1, 0, 2, 3]);
  });
  it("keeps the two colourings apart", () => {
    expect(rampOf(-5)).toBe(0);
    expect(rampOf(500)).toBe(1);
    for (let r = 0; r < 24; r++) for (let c = 0; c < 12; c++) expect([2, 3, 4]).toContain(patternOf(r, c));
  });
});

describe("the thread", () => {
  it("falls to the ground, keeps its length and comes to rest", () => {
    const t = new Thread({ x: 100, h: 60, d: 4 }, { left: 0, right: 400, deep: 17 });
    t.feed(120, 0.2);
    for (let i = 0; i < 400; i++) t.step(DT);
    let length = 0;
    for (let i = 1; i < t.n; i++) length += Math.hypot(t.x[i] - t.x[i - 1], t.h[i] - t.h[i - 1], t.d[i] - t.d[i - 1]);
    expect(length).toBeGreaterThan((t.n - 1) * LINK * 0.75);
    expect(length).toBeLessThan((t.n - 1) * LINK * 1.25);
    for (let i = 0; i < t.n; i++) expect(t.h[i]).toBeGreaterThanOrEqual(0);
    expect(t.pace).toBeLessThan(40);
  });
});

describe("play", () => {
  it("lets the loose end go by itself, opens a few stitches and rests", () => {
    const p = play();
    p.letGo();
    expect(rest(p)).toBeLessThan(5);
    expect(isOpen(p)).toBe(4);
  });
  it("comes undone as it is pulled, half the word at most, and knits itself again", () => {
    const p = play();
    p.letGo();
    rest(p);
    const { x, h } = p.runs[0].thread;
    expect(p.press(x[0], 97 - h[0], 20)).toBe(true);
    for (let i = 0; i < 600; i++) {
      p.drag(500 + Math.sin(i / 8) * 90, 60);
      p.step(DT);
    }
    expect(isOpen(p)).toBeGreaterThan(p.total * 0.3);
    expect(isOpen(p)).toBeLessThanOrEqual(p.total / 2);
    p.release();
    run(p, 2);
    expect(isOpen(p)).toBeLessThanOrEqual(6);
    expect(rest(p)).toBeLessThan(5);
  });
  it("pulls a loop out of a letter only when the hand moves", () => {
    const p = play();
    p.letGo();
    rest(p);
    expect(p.press(78, 50, 12)).toBe(true);
    p.step(DT);
    expect(p.runs).toHaveLength(1);
    for (let i = 0; i < 40; i++) {
      p.drag(78 + i * 3, 50);
      p.step(DT);
    }
    expect(p.runs).toHaveLength(2);
    p.release();
    rest(p);
    expect(p.runs).toHaveLength(1);
  });
  it("takes a click in the hole of a letter for the letter, and none beside the word", () => {
    const p = play();
    expect(p.poke(250, 50, 12)).toBe(true);
    expect(p.poke(160, 50, 12)).toBe(false);
  });
  it("winds the word into a ball on the third go and brings it back in a pattern", () => {
    const p = play();
    p.letGo();
    rest(p);
    for (let i = 0; i < 3; i++) {
      p.poke(78, 50, 12);
      run(p, 0.3);
    }
    expect(p.ball).not.toBeNull();
    // Clicks do not start it over.
    for (let i = 0; i < 20; i++) p.poke(78, 50, 12);
    expect(rest(p, 9)).toBeLessThan(7);
    expect(p.ball).toBeNull();
    expect(p.patterned).toBe(true);
    expect([...p.tint].every((v) => v >= 2)).toBe(true);
    p.plain();
    rest(p);
    expect(p.patterned).toBe(false);
    expect([...p.tint].every((v) => v <= 1)).toBe(true);
  });
});

describe("the stage", () => {
  const measured = (width: number, height: number, box: [number, number, number, number], logo: [number, number, number, number], phone: boolean) => {
    const rect = ([left, top, w, h]: [number, number, number, number]) => ({ left, top, width: w, height: h });
    return stageOf({ width, height, phone, box: rect(box), logo: rect(logo), rows: [rect([48, logo[1] + 150, 600, 40])] });
  };
  it("keeps the two clear of the title at a desk", () => {
    const s = measured(1440, 540, [480, 0, 960, 540], [48, 180, 500, 100], false);
    expect(s.left + 500 * s.u).toBeLessThan(s.photo.left + 700 * s.photo.scale);
    expect(s.photo.left + 1140 * s.photo.scale).toBeLessThanOrEqual(1440);
  });
  it("puts both faces over the title on a phone and leaves no gap beside the picture", () => {
    const s = measured(390, 450, [0, 0, 390, 219], [18, 150, 354, 71], true);
    expect(436 * s.photo.scale).toBeLessThanOrEqual(s.top);
    expect(s.photo.left).toBeLessThanOrEqual(0);
    expect(s.photo.left + 1280 * s.photo.scale).toBeGreaterThanOrEqual(390);
  });
});

describe("params", () => {
  it("falls back to the defaults", () => {
    expect(parseKnitworkParams({})).toEqual(KNITWORK_DEFAULTS);
  });
});
