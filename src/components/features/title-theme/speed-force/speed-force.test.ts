import { describe, expect, it } from "vitest";
import { createRng, type Point } from "../kit";
import { strike } from "./bolt";
import { crawl, traceLoops } from "./contour";
import { parseSpeedForceParams, SPEED_FORCE_DEFAULTS } from "./params";
import { buildPath, pathAt, runAt, runSeconds, smoothLine, type PathInput, type RunPath } from "./path";
import { addSegment, createSegments, cutSegments, pasteSegments, SEG_FLOATS } from "./segments";
import { aroundFace, clearOfFace, FACE, SUIT_LINES, type Face } from "./suit";

// The hero at 1440x900.
const ink = { left: 48, top: 260, width: 500, height: 73 };
const face: Face = { x: 480 + FACE.u * 960, y: FACE.v * 540, rx: FACE.ru * 960, ry: FACE.rv * 540 };
const trail: Point[] = [[0.06, 0.168], [0.27, 0.17], [0.38, 0.182], [0.48, 0.202], [0.591, 0.205]].map(([u, v]) => ({ x: 480 + u * 960, y: v * 540 }));
const input: PathInput = { ink, width: 1440, height: 540, trail, face };
const ear = trail[trail.length - 1];
const reach = (x: number, y: number) => Math.hypot((x - face.x) / face.rx, (y - face.y) / face.ry);
const samples = (p: RunPath) => Array.from({ length: p.n }, (_, i) => pathAt(p, i * 4));

describe("the run", () => {
  it("comes in from the left, passes behind and in front of the letters, and ends at his ear", () => {
    const p = buildPath(input);
    const all = samples(p);
    expect(all[0].x).toBeLessThan(0);
    const over = all.filter((q) => q.x > ink.left && q.x < ink.left + ink.width && q.y > ink.top - 40);
    expect(over.some((q) => q.depth > 0.95)).toBe(true);
    expect(over.some((q) => q.depth < 0.05)).toBe(true);
    expect(Math.hypot(all[p.n - 1].x - ear.x, all[p.n - 1].y - ear.y)).toBeLessThan(6);
    expect(p.trailFrom).toBeLessThan(p.exitFrom);
  });
  it("never jumps, and lasts as long as an event may", () => {
    for (const drawn of [undefined, [{ x: 760, y: 240 }, { x: 560, y: 170 }, { x: 150, y: 210 }]]) {
      const p = buildPath({ ...input, drawn });
      const all = samples(p);
      for (let i = 1; i < all.length; i++) expect(Math.hypot(all[i].x - all[i - 1].x, all[i].y - all[i - 1].y)).toBeLessThan(9);
      const seconds = runSeconds(p, ink.width);
      expect(seconds).toBeGreaterThanOrEqual(1.4);
      expect(seconds).toBeLessThanOrEqual(2.5);
      expect(runAt(p, 1)).toBeCloseTo(p.length);
    }
  });
  it("follows the line that was drawn, from the emblem and back to it", () => {
    const drawn = [{ x: 760, y: 240 }, { x: 640, y: 90 }, { x: 420, y: 100 }, { x: 250, y: 130 }, { x: 150, y: 210 }];
    const p = buildPath({ ...input, drawn });
    expect(p.drawnTo).toBeGreaterThan(p.drawnFrom);
    const run = samples(p).slice(Math.floor(p.drawnFrom / 4), Math.ceil(p.drawnTo / 4) + 1);
    for (const d of smoothLine(drawn)) expect(Math.min(...run.map((q) => Math.hypot(q.x - d.x, q.y - d.y)))).toBeLessThan(8);
    const all = samples(p);
    for (const q of [all[0], all[p.n - 1]]) expect(Math.hypot(q.x - ear.x, q.y - ear.y)).toBeLessThan(6);
  });
  it("goes round his face, whatever was drawn, and keeps what lies between two crossings", () => {
    const drawn = [{ x: 1240, y: 200 }, { x: 1000, y: 210 }, { x: 800, y: 60 }, { x: 1000, y: 160 }, { x: 1240, y: 190 }];
    const all = samples(buildPath({ ...input, drawn }));
    for (const q of all) expect(reach(q.x, q.y)).toBeGreaterThan(1.05);
    expect(all.some((q) => q.x < 830 && q.x > 780 && q.y < 100)).toBe(true);
  });
});

describe("the suit", () => {
  it("carries the lightning past the face, never over it", () => {
    for (const line of SUIT_LINES) for (const [u, v] of line) expect(reach(480 + u * 960, v * 540)).toBeGreaterThan(1);
  });
  it("turns an arc and a point away from the face", () => {
    const g = aroundFace([ear.x, ear.y, 0, 1300, 300, 0], face);
    for (let i = 0; i < g.length; i += 3) expect(reach(g[i], g[i + 1])).toBeGreaterThan(1);
    const [x, y] = clearOfFace(face.x, face.y, face);
    expect(reach(x, y)).toBeGreaterThan(1.1);
    expect(clearOfFace(100, 100, face)).toEqual([100, 100]);
  });
});

describe("lightning", () => {
  const style = { width: 1, gain: 1, hue: 0, rough: 0.2, seed: 3, phase: 0, bend: 46, twigs: 2, twigLen: 20, tail: 0.1, pinStart: true, pinEnd: true };
  it("is the same for the same seed, stays by its guide and starts on it", () => {
    const [a, b] = [createSegments(2000), createSegments(2000)];
    strike(a, [0, 100, 0, 400, 100, 0], createRng(7), { ...style, twigs: 0 });
    strike(b, [0, 100, 0, 400, 100, 0], createRng(7), { ...style, twigs: 0 });
    expect(Array.from(a.data)).toEqual(Array.from(b.data));
    expect(a.n).toBeGreaterThan(60);
    expect(Math.hypot(a.data[0], a.data[1] - 100)).toBeLessThan(2);
    for (let i = 0; i < a.n; i++) expect(Math.abs(a.data[i * SEG_FLOATS + 1] - 100)).toBeLessThan(40);
  });
  it("shows a kept strike again, dimmer, and never past the end of the buffer", () => {
    const o = createSegments(3);
    addSegment(o, 1, 2, 3, 4, 1, 1, 0.8, 0.4, 0, 0.5);
    addSegment(o, 3, 4, 5, 6, 1, 1, 0.4, 0.2, 0, 0.5);
    const kept = cutSegments(o, 0);
    pasteSegments(o, kept, 0.5, 0.1);
    expect(o.n).toBe(3);
    expect(Array.from(o.data.slice(2 * SEG_FLOATS, 2 * SEG_FLOATS + 9)).map((v) => Number(v.toFixed(3)))).toEqual([1, 2, 3, 4, 1, 1, 0.4, 0.2, 0.1]);
  });
  it("stops quietly when the buffer is full", () => {
    const o = createSegments(5);
    strike(o, [0, 0, 0, 900, 0, 0], createRng(1), style);
    addSegment(o, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0);
    expect(o.n).toBe(5);
  });
});

describe("the letters", () => {
  // Two blocks of 40 px, 20 px apart.
  const [w, h] = [120, 60];
  const alpha = Array.from({ length: w * h }, (_, i) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    return y >= 10 && y < 50 && ((x >= 10 && x < 50) || (x >= 70 && x < 110)) ? 255 : 0;
  });
  it("traces one outline per block and leaves specks out", () => {
    expect(traceLoops(alpha, w, h)).toHaveLength(2);
    const speck = alpha.slice();
    speck[2 * w + 60] = 255;
    expect(traceLoops(speck, w, h)).toHaveLength(2);
  });
  it("crawls from one block to the next", () => {
    const g = crawl(traceLoops(alpha, w, h), 12, 12, 1, 400, 40, createRng(4));
    const xs = g.filter((_, i) => i % 3 === 0);
    expect(Math.min(...xs)).toBeLessThan(50);
    expect(Math.max(...xs)).toBeGreaterThan(68);
  });
});

it("reads its params and keeps them in range", () => {
  expect(parseSpeedForceParams({})).toEqual(SPEED_FORCE_DEFAULTS);
  expect(parseSpeedForceParams({ glow: 99 }).glow).toBeLessThanOrEqual(1.6);
});
