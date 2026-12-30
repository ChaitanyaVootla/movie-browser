import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { BAND_LASTS, LANDS, poseAt, sizeAt } from "./band";
import { Body, STEP } from "./body";
import { grabAt, groundedShapes, letterOf, skinOf } from "./letters";
import { traceLetters } from "./outline";
import { ELASTIC_DEFAULTS, parseElasticParams } from "./params";
import { Play } from "./play";
import { FOUR, moveOf, stageOf, type Measured } from "./stage";

/** Four plain letters, 105 rows high: L, a bar, a ring, an E. */
function word() {
  const [w, h] = [200, 105];
  const alpha = new Uint8Array(w * h);
  const fill = (x0: number, y0: number, x1: number, y1: number, v = 255) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) alpha[y * w + x] = v;
  };
  fill(6, 20, 22, 100);
  fill(6, 84, 44, 100);
  fill(52, 20, 70, 100);
  fill(80, 30, 124, 100);
  fill(94, 44, 110, 86, 0);
  fill(134, 24, 150, 100);
  for (const y of [24, 54, 84]) fill(134, y, 176, y + 16);
  return groundedShapes(traceLetters(alpha, w, h)).map(letterOf);
}
const letters = word();
const area = (b: Body): number => {
  let sum = 0;
  for (let c = 0; c < b.at.fill.length; c++) {
    const n = Array.from(b.at.cells.subarray(c * 4, c * 4 + 4));
    for (let i = 0; i < 4; i++) sum += (b.x[n[i]] * b.y[n[(i + 1) % 4]] - b.x[n[(i + 1) % 4]] * b.y[n[i]]) / 2;
  }
  return Math.abs(sum);
};
/** How wide it is at every row of nodes against its rest, from the top down. */
const widths = (b: Body): number[] => {
  const rows = new Map<number, number[]>();
  for (let i = 0; i < b.n; i++) rows.set(b.at.y[i], [...(rows.get(b.at.y[i]) ?? []), i]);
  return Array.from(rows.entries())
    .sort((p, q) => p[0] - q[0])
    .map(([, row]) => {
      const [i, j] = [row[0], row[row.length - 1]];
      return Math.hypot(b.x[j] - b.x[i], b.y[j] - b.y[i]) / (b.at.x[j] - b.at.x[i]);
    });
};
const pulled = (k: number, dx: number, dy: number) => {
  const [l, b] = [letters[k], new Body(letters[k].lattice)];
  const g = grabAt(l.lattice, b.x, b.y, (l.left + l.right) / 2, l.top + 6);
  [g.x, g.y] = [g.x + dx, g.y + dy];
  b.hold(g);
  for (let i = 0; i < 240; i++) b.step(0, 0);
  return b;
};

describe("the cut", () => {
  it("finds the letters from left to right, standing on the ground, holes kept", () => {
    expect(letters).toHaveLength(4);
    expect(letters.map((l) => Math.round(l.left))).toEqual([...letters.map((l) => Math.round(l.left))].sort((a, b) => a - b));
    for (const l of letters) expect(l.lattice.feet.length).toBeGreaterThan(1);
    const skin = skinOf(letters);
    expect(Object.values(skin).some((v) => v instanceof Float32Array && v.length > 0 && v.every(Number.isFinite))).toBe(true);
  });
});

describe("the rubber", () => {
  it("is still when nothing touches it", () => {
    const b = new Body(letters[3].lattice);
    for (let i = 0; i < 200; i++) b.step(0, 0);
    expect(b.unrest().off).toBeLessThan(0.02);
  });
  it("gets thin when it is pulled long, and its feet stay", () => {
    const b = pulled(1, 0, -60);
    b.thin();
    expect(Math.min(...b.y)).toBeLessThan(letters[1].top - 35);
    expect(Math.min(...b.thick)).toBeLessThan(0.85);
    const long = Math.min(...b.y) / letters[1].top;
    expect(area(b) / area(new Body(letters[1].lattice))).toBeLessThan(long * 0.95);
    for (const i of b.at.feet) expect(Math.abs(b.y[i])).toBeLessThan(1.5);
  });
  it("gets a waist in the middle: the feet and the end in the hand keep their width", () => {
    const w = widths(pulled(1, 0, -58));
    const waist = Math.min(...w);
    expect(waist).toBeGreaterThan(0.48);
    expect(waist).toBeLessThan(0.8);
    expect(w[0]).toBeGreaterThan(0.97);
    expect(w[w.length - 1]).toBeGreaterThan(0.95);
    const at = w.indexOf(waist);
    expect(at).toBeGreaterThan(2);
    expect(at).toBeLessThan(w.length - 3);
    // One smooth hollow: narrower all the way to the waist, wider all the way from it.
    for (let i = 1; i < w.length; i++) expect((w[i] - w[i - 1]) * (i <= at ? -1 : 1)).toBeGreaterThan(-0.03);
  });
  it("is short and wide 60 to 120 ms after it is let go", () => {
    const b = pulled(1, 0, -58);
    b.hold(null);
    let [low, wide] = [1, 1];
    for (let t = STEP; t < 0.12; t += STEP) {
      b.step(0, 0);
      if (t < 0.055) continue;
      low = Math.min(low, Math.min(...b.y) / letters[1].top);
      wide = Math.max(wide, ...widths(b));
    }
    expect(low).toBeLessThan(0.85);
    expect(low).toBeGreaterThan(0.5);
    expect(wide).toBeGreaterThan(1.2);
  });
  it("runs past its place, swings a few times less and less, and is home exactly", () => {
    const b = pulled(1, 45, 0);
    b.hold(null);
    const turns: number[] = [];
    let [last, way] = [b.x[0] - b.at.x[0], 0];
    for (let i = 0; i < 360; i++) {
      b.step(0, 0);
      const d = b.x[0] - b.at.x[0];
      if (way && (d - last) * way < 0) turns.push(last);
      way = d - last;
      last = d;
    }
    expect(Math.min(...turns)).toBeLessThan(-4);
    const seen = turns.filter((t) => Math.abs(t) > 1.5);
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(seen.length).toBeLessThan(12);
    expect(Math.abs(last)).toBeLessThan(0.6);
  });
});

const PAGES: [string, Measured][] = (
  [
    [1920, 648, [768, 0, 1152, 648], [48, 327, 500, 105], [48, 464, 569, 23]],
    [1440, 540, [480, 0, 960, 540], [48, 219, 500, 105], [48, 356, 569, 23]],
    [1280, 480, [427, 0, 853, 480], [48, 159, 500, 105], [48, 296, 569, 23]],
    [1024, 461, [205, 0, 819, 461], [48, 140, 500, 105], [48, 277, 569, 23]],
    [820, 708, [-439, 0, 1259, 708], [32, 403, 500, 105], [32, 532, 569, 23]],
    [390, 442, [0, 0, 390, 219], [65, 187, 260, 55], [16, 254, 358, 39]],
  ] as const
).map(([width, height, b, l, t]) => {
  const rect = ([left, top, w, h]: readonly [number, number, number, number]) => ({ left, top, width: w, height: h });
  return [`${width}`, { width, height, phone: width < 768, box: rect(b), logo: rect(l), rows: [rect(t)] }];
});

describe.each(PAGES)("the page at %s", (_, m) => {
  const s = stageOf(m);
  it("shows all four whole and clear of the title", () => {
    const { left, top, scale } = s.photo;
    expect(left + FOUR.left * scale).toBeGreaterThanOrEqual(0);
    expect(left + FOUR.right * scale).toBeLessThanOrEqual(m.width);
    expect(top + FOUR.face * scale).toBeGreaterThan(10);
    if (s.kind === "beside") expect(left + FOUR.left * scale).toBeGreaterThan(m.logo.left + m.logo.width + 20);
    else expect(top + FOUR.feet * scale).toBeLessThan(m.logo.top);
    expect(moveOf(s, m.box)).not.toContain("NaN");
  });
  it("keeps the third go in its strip, off the text and the faces", () => {
    for (let t = 0; t <= BAND_LASTS; t += 0.02) {
      for (const mid of [16, 250, 484]) {
        const p = poseAt(t, mid, 500, s.room);
        expect(s.left + (p.x - 16 * p.s) * s.u).toBeGreaterThanOrEqual(0);
        expect(s.left + (p.x + 16 * p.s) * s.u).toBeLessThanOrEqual(m.width);
        expect(p.y).toBeLessThanOrEqual(0.001);
        const top = s.foot + (p.y - 105 * p.s) * s.u;
        if (s.kind === "above") expect(top).toBeGreaterThan(s.photo.top + 255 * s.photo.scale);
      }
    }
  });
});

describe("the play", () => {
  const room = stageOf(PAGES[1][1]).room;
  const fresh = () => new Play(letters, room, 11, 1, createRng(5));
  const run = (p: Play, seconds: number) => {
    let t = 0;
    while (p.lively && t < seconds) {
      p.step(1 / 60);
      t += 1 / 60;
    }
    return t;
  };
  it("changes with every click and sleeps after each", () => {
    const p = fresh();
    for (const go of [1, 2, 3, 1]) {
      expect(p.poke(60, -30)).toBe(true);
      expect(p.go).toBe(go);
      expect(run(p, 9)).toBeLessThan(8);
      expect(p.poses.every((q) => q.s === 1 && q.y === 0)).toBe(true);
    }
    expect(p.poke(60, -300)).toBe(false);
  });
  it("cannot be hurried: a click during the third go does nothing", () => {
    const p = fresh();
    p.draw();
    p.step(1 / 60);
    const go = p.go;
    for (let i = 0; i < 20; i++) p.poke(60, -30);
    expect(p.go).toBe(go);
    expect(p.band).toBeLessThan(0.1);
  });
  it("squashes the word when the third go lands", () => {
    const p = fresh();
    p.draw();
    let low = 1;
    while (p.band >= 0 && p.band < LANDS + 0.2) {
      p.step(1 / 60);
      if (p.band > LANDS) low = Math.min(low, Math.min(...p.bodies[1].y) / letters[1].top);
    }
    expect(low).toBeLessThan(0.85);
  });
  it("lets a letter that is pulled too far come off and fly home", () => {
    const p = fresh();
    expect(p.press(60, -60)).toBe(true);
    let high = 0;
    for (let i = 0; i < 400; i++) {
      if (i < 40) p.drag(60 + i * 3, -60 - i * 6);
      if (i === 40) p.release();
      p.step(1 / 60);
      high = Math.min(high, Math.max(...p.bodies[1].y));
    }
    expect(high).toBeLessThan(-8);
    run(p, 6);
    expect(p.bodies[1].unrest().off).toBeLessThan(0.05);
    expect(p.lively).toBe(false);
  });
  it("survives a hand that never stops", () => {
    const p = fresh();
    const rng = createRng(9);
    for (let i = 0; i < 900; i++) {
      const [x, y] = [rng() * 200, -rng() * 90];
      if (i % 9 === 0) p.press(x, y);
      p.drag(x + rng() * 500 - 250, y - rng() * 400);
      if (i % 9 === 7) p.release();
      if (i % 13 === 0) p.poke(x, y);
      if (i % 50 === 0) p.drop(-300);
      p.touch({ x, y, vx: 4000 * (rng() - 0.5), vy: 4000 * (rng() - 0.5) });
      p.step(1 / 60);
    }
    p.release();
    expect(p.bodies.every((b) => b.x.every(Number.isFinite) && b.y.every(Number.isFinite))).toBe(true);
    expect(run(p, 15)).toBeLessThan(12);
  });
  it("drops at uneven gaps, the first one soon", () => {
    const p = fresh();
    expect(p.gap(true)).toBeLessThan(2);
    expect(new Set([p.gap(false), p.gap(false), p.gap(false)]).size).toBe(3);
  });
});

it("knows its size at both ends and its params", () => {
  expect(sizeAt(0, 1.4)).toBe(1);
  expect(sizeAt(BAND_LASTS, 1.4)).toBe(1);
  expect(parseElasticParams({})).toEqual(ELASTIC_DEFAULTS);
  expect(STEP).toBeLessThan(1 / 60);
});
