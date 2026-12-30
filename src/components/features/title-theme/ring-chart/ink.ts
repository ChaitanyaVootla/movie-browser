/**
 * The sea chart, drawn once by a pen of our own: coasts with their waterlines, hills, a serpent, a whale, arms out of the
 * deep, ships, winds, stars and moons, lines of the compass. No lettering. Red is ink, green the route, blue a wash of colour.
 * All of it is one drawing: the rings cut it up, and it only fits when they are turned right.
 */
import type { Point } from "../kit/geometry";
import { between, createRng, type Rng } from "../kit/rng";
import { CROSS, EDGES } from "./rings";

export const SHEET = 1536;
/** Half the drawing, a little inside the sheet. */
export const HALF = SHEET / 2 - 6;
const TAU = Math.PI * 2;
/** How broad the pen is: on the page the whole chart is only 600 px wide. */
const PEN = 1.75;

type Ctx = CanvasRenderingContext2D;
const polar = (r: number, a: number): Point => ({ x: Math.cos(a) * r, y: Math.sin(a) * r });

class Pen {
  constructor(private readonly c: Ctx, readonly rng: Rng) {
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    c.lineJoin = "round";
    c.translate(SHEET / 2, SHEET / 2);
    c.scale(HALF, HALF);
  }
  /** A line that swells and thins like one from a quill. `w`: thousandths of the radius. */
  line(points: readonly Point[], w = 2.2, ink = 0.8, close = false): void {
    const { c } = this;
    const p = close ? [...points, points[0]] : points;
    const seed = this.rng() * 9;
    c.strokeStyle = `rgb(${Math.round(255 * ink)},0,0)`;
    const run = 5;
    for (let i = 0; i < p.length - 1; i += run) {
      c.lineWidth = (w * PEN * (0.8 + 0.35 * Math.sin(seed + i * 0.23))) / 1000;
      c.beginPath();
      c.moveTo(p[i].x, p[i].y);
      for (let k = i + 1; k <= Math.min(p.length - 1, i + run); k++) c.lineTo(p[k].x, p[k].y);
      c.stroke();
    }
  }
  arc(r: number, w = 1.6, ink = 0.7): void {
    this.line(Array.from({ length: 181 }, (_, i) => polar(r + 0.0007 * Math.sin(i * 1.3), (i / 180) * TAU)), w, ink);
  }
  fill(points: readonly Point[], r: number, g: number, b: number): void {
    const { c } = this;
    c.fillStyle = `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
    c.beginPath();
    points.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.fill();
  }
  /** Nothing drawn so far shows inside: what stands in front. */
  clear(points: readonly Point[]): void {
    const { c } = this;
    c.globalCompositeOperation = "multiply";
    c.fillStyle = "rgb(20,255,255)";
    c.beginPath();
    points.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.fill();
    c.globalCompositeOperation = "lighter";
  }
  route(points: readonly Point[]): void {
    const { c } = this;
    c.strokeStyle = "rgb(0,255,0)";
    c.lineWidth = 0.0085;
    c.beginPath();
    points.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.stroke();
  }
}

/** Moves, turns and scales points drawn round 0, 0 to a place. */
const put = (at: Point, turn: number, size: number, flip = 1) => (p: Point): Point => ({
  x: at.x + (p.x * flip * Math.cos(turn) - p.y * Math.sin(turn)) * size, y: at.y + (p.x * flip * Math.sin(turn) + p.y * Math.cos(turn)) * size,
});
const along = (n: number, f: (t: number) => Point): Point[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** A coast: a ragged closed line round a middle, `long` by `wide`. */
function coast(rng: Rng, at: Point, long: number, wide: number, turn: number): Point[] {
  const waves = Array.from({ length: 11 }, (_, i) => [i + 1, between(rng, 0, TAU), between(rng, 0.4, 1) / (1.2 + i * 0.85)] as const);
  const bay = between(rng, 0, TAU);
  return along(190, (t) => {
    const a = t * TAU;
    let r = 1 + waves.reduce((sum, [k, f, much]) => sum + 0.34 * much * Math.sin(k * a + f), 0) + 0.02 * Math.sin(a * 47) + 0.018 * Math.sin(a * 83 + 1);
    r -= 0.42 * Math.exp(-((Math.cos(a - bay) - 1) ** 2) * 60);
    return put(at, turn, 1)({ x: Math.cos(a) * long * r, y: Math.sin(a) * wide * r });
  }).slice(0, -1);
}

function land(pen: Pen, at: Point, long: number, wide: number, turn: number): void {
  const { rng } = pen;
  const edge = coast(rng, at, long, wide, turn);
  const grown = (k: number) => edge.map((p, i) => {
    const [a, b] = [edge[(i + edge.length - 2) % edge.length], edge[(i + 2) % edge.length]];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: p.x + ((b.y - a.y) / l) * k, y: p.y - ((b.x - a.x) / l) * k };
  });
  pen.clear(grown(0.004));
  pen.fill(edge, 0, 0, 0.42);
  pen.line(edge, 3.6, 0.95, true);
  // Waterlines: the farther out the fainter.
  [0.008, 0.0165, 0.027, 0.04].forEach((k, i) => pen.line(grown(k), 1.5 - i * 0.2, 0.55 - i * 0.12, true));
  // Short strokes on the shadow side of the coast.
  edge.forEach((p, i) => {
    const q = edge[(i + 1) % edge.length];
    if (i % 2 === 0 && q.x - p.x < 0) pen.line([p, { x: p.x + 0.007, y: p.y - 0.012 * between(rng, 0.6, 1.4) }], 1.3, 0.6);
  });
  const place = put(at, turn, 1);
  const hills = Math.round(long * wide * 900);
  for (let i = 0; i < hills; i++) {
    const [a, r] = [rng() * TAU, Math.sqrt(rng()) * 0.62];
    hill(pen, place({ x: Math.cos(a) * long * r, y: Math.sin(a) * wide * r }), between(rng, 0.014, 0.027));
  }
}
function hill(pen: Pen, at: Point, s: number): void {
  const { rng } = pen;
  const lean = between(rng, -0.2, 0.2);
  const left = along(6, (t) => ({ x: at.x + (-1 + t * (1 + lean)) * s, y: at.y - s * 1.15 * t ** 0.8 }));
  const right = along(6, (t) => ({ x: at.x + (lean + t * (1 - lean)) * s, y: at.y - s * 1.15 * (1 - t) ** 1.25 }));
  pen.clear([...left, ...right]);
  pen.line([...left, ...right], 2, 0.85);
  for (let i = 1; i < 6; i++) pen.line([right[i], { x: right[i].x - s * 0.2, y: Math.min(at.y, right[i].y + s * 0.42) }], 1.2, 0.6);
}

/** A body along a middle line: outline, belly, rows of scales or bands. */
function body(pen: Pen, line: readonly Point[], thick: (t: number) => number, bands: number, fill = true): void {
  const side = (k: number) => line.map((p, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const w = thick(i / (line.length - 1)) * k;
    return { x: p.x - ((b.y - a.y) / l) * w, y: p.y + ((b.x - a.x) / l) * w };
  });
  const [up, down] = [side(-1), side(1)];
  if (fill) pen.clear([...up, ...[...down].reverse()]);
  pen.fill([...up, ...[...down].reverse()], 0, 0, 0.22);
  pen.line(up, 2.8, 0.95);
  pen.line(down, 2.4, 0.9);
  const belly = side(0.45);
  for (let i = 1; i < bands; i++) {
    const at = Math.round((i / bands) * (line.length - 1));
    const [a, b] = [down[at], belly[at]];
    pen.line([a, b], 1.3, 0.6);
    const back = side(-0.35)[Math.min(line.length - 1, at + 1)];
    pen.line([up[at], back], 1.1, 0.5);
  }
  pen.line(belly, 1.2, 0.5);
}
const sea = (pen: Pen, at: Point, wide: number, n = 4) => {
  for (let i = 0; i < n; i++) {
    const [y, w, x] = [at.y + i * 0.011, wide * between(pen.rng, 0.5, 1), at.x + wide * between(pen.rng, -0.25, 0.25)];
    pen.line(along(16, (t) => ({ x: x - w + 2 * w * t, y: y + 0.004 * Math.sin(t * TAU * (2 + i)) })), 1.4, 0.55);
  }
};

function serpent(pen: Pen, at: Point, s: number, turn: number): void {
  const place = put(at, turn, s);
  // Three bows out of the water, the last one is the tail.
  [[0.05, 0.62, 0.2], [0.72, 0.5, 0.17], [1.28, 0.32, 0.11]].forEach(([x, w, fat], k) => {
    body(pen, along(26, (t) => place({ x: x + w * t, y: -Math.sin(t * Math.PI) * w * 0.95 })), (t) => s * fat * 0.5 * (0.75 + 0.35 * Math.sin(t * Math.PI)) * (k === 2 ? 1 - 0.75 * t : 1), 11);
    sea(pen, place({ x: x + w / 2, y: 0.05 }), s * w * 0.8, 2);
  });
  // Neck and head.
  const neck = along(30, (t) => place({ x: -0.06 - 0.34 * Math.sin(t * 2.5) - 0.16 * t, y: -1.02 * t + 0.02 }));
  body(pen, neck, (t) => s * (0.105 - 0.035 * t), 14);
  const head = [[0, 0.06], [0.05, -0.08], [0.0, -0.2], [-0.12, -0.24], [-0.27, -0.17], [-0.43, -0.13], [-0.47, -0.08], [-0.3, -0.06], [-0.2, -0.045], [-0.3, 0.0], [-0.4, 0.055], [-0.3, 0.075], [-0.14, 0.08]].map(([x, y]) => place({ x: x - 0.42, y: y - 1 }));
  pen.clear(head);
  pen.fill(head, 0, 0, 0.22);
  pen.line(head, 3, 0.95, true);
  const eye = place({ x: -0.55, y: -1.14 });
  pen.fill(along(8, (t) => ({ x: eye.x + Math.cos(t * TAU) * 0.018 * s, y: eye.y + Math.sin(t * TAU) * 0.018 * s })), 0.95, 0, 0);
  // A crest down the neck.
  for (let i = 2; i < 26; i += 3) {
    const [p, q] = [neck[i], neck[i + 2]];
    const out = { x: p.x + (q.y - p.y) * -1.6 + (p.x - q.x) * 0.4, y: p.y + (q.x - p.x) * 1.6 + (p.y - q.y) * 0.4 };
    pen.line([p, out, q], 1.8, 0.8);
  }
  sea(pen, place({ x: -0.05, y: 0.06 }), s * 0.3, 3);
}
function arms(pen: Pen, at: Point, s: number, turn: number): void {
  const place = put(at, turn, s);
  [[-0.55, -0.5, 0.8], [-0.2, 0.55, 1.15], [0.16, -0.45, 1.3], [0.5, 0.6, 0.85]].forEach(([x, bend, high]) => {
    // Up out of the water and rolled in at the end.
    const line = along(44, (t) => {
      const roll = Math.max(0, t - 0.55) / 0.45;
      const a = -Math.PI / 2 + bend * t * 1.2 + Math.sign(bend) * roll * roll * 6.6;
      return { x: a, y: t };
    });
    let p = { x, y: 0 };
    const points = line.map(({ x: a, y: t }) => {
      const step = (high / 44) * (1 - 0.62 * Math.max(0, t - 0.5) * 2);
      p = { x: p.x + Math.cos(a) * step, y: p.y + Math.sin(a) * step };
      return place(p);
    });
    body(pen, points, (t) => s * 0.085 * (1 - 0.86 * t), 17);
    for (let i = 5; i < 38; i += 3) pen.line(along(6, (t) => ({ x: points[i].x + Math.cos(t * TAU) * s * 0.02 * (1 - i / 50), y: points[i].y + Math.sin(t * TAU) * s * 0.02 * (1 - i / 50) })), 1.2, 0.6);
  });
  sea(pen, place({ x: 0, y: 0.03 }), s * 0.75, 5);
}
function whale(pen: Pen, at: Point, s: number, turn: number): void {
  const place = put(at, turn, s);
  body(pen, along(34, (t) => place({ x: -0.75 + 1.5 * t, y: -0.1 - 0.12 * Math.sin(t * Math.PI) - 0.5 * Math.max(0, t - 0.72) ** 1.3 * 2 })), (t) => s * 0.27 * Math.sin(Math.min(1, t * 2.6 + 0.22) * Math.PI * 0.5) * (1 - 0.88 * Math.max(0, t - 0.25) ** 0.9 * 1.25), 19);
  const tail = [[0.72, -0.44], [0.98, -0.72], [0.86, -0.42], [1.08, -0.3], [0.78, -0.36]].map(([x, y]) => place({ x, y }));
  pen.fill(tail, 0, 0, 0.22);
  pen.line(tail, 2.6, 0.9, true);
  for (const k of [-1, 1]) pen.line(along(16, (t) => place({ x: -0.42 + k * (0.05 + 0.24 * t), y: -0.38 - 0.5 * Math.sin(t * 2.5) })), 2, 0.75);
  sea(pen, place({ x: -0.05, y: 0.12 }), s * 0.85, 4);
}
function ship(pen: Pen, at: Point, s: number, turn: number, flip: number): void {
  const place = put(at, turn, s, flip);
  const hull = [[-0.6, -0.12], [-0.5, 0.1], [-0.3, 0.2], [0.35, 0.2], [0.55, 0.08], [0.72, -0.26], [0.45, -0.2], [0.4, -0.05], [-0.35, -0.03], [-0.38, -0.12]].map(([x, y]) => place({ x, y }));
  pen.clear(hull);
  pen.fill(hull, 0.3, 0, 0.3);
  pen.line(hull, 2.4, 0.95, true);
  for (const y of [0.03, 0.09, 0.15]) pen.line([place({ x: -0.48 + y, y }), place({ x: 0.52 - y, y })], 1.1, 0.6);
  for (const [x, high] of [[-0.32, 0.85], [0.03, 1.1], [0.36, 0.82]]) {
    pen.line([place({ x, y: -0.05 }), place({ x, y: -high })], 2, 0.9);
    [0.28, 0.62].forEach((y0, k) => {
      const [w, top, foot] = [0.19 - k * 0.05, -high * (y0 + 0.31), -high * y0];
      const sail = [...along(5, (t) => ({ x: x - w + 2 * w * t, y: top })), ...along(6, (t) => ({ x: x + w + 0.07 * Math.sin(t * 3.14), y: top + (foot - top) * t })), ...along(6, (t) => ({ x: x + w * 1.1 - 2.2 * w * t, y: foot - 0.05 * Math.sin(t * 3.14) }))].map(place);
      pen.clear(sail);
      pen.line(sail, 1.8, 0.85, true);
      pen.line([place({ x: x + w * 0.6, y: top }), place({ x: x + w * 0.7, y: foot })], 1.1, 0.45);
    });
  }
  pen.line([place({ x: -0.6, y: -0.12 }), place({ x: -0.95, y: -0.36 })], 2, 0.85);
  sea(pen, place({ x: 0, y: 0.2 }), s * 0.65, 3);
}
/** A wind: a cloud of curls that blows inwards. */
function wind(pen: Pen, a: number): void {
  const { rng } = pen;
  const place = put(polar(0.925, a), a + Math.PI / 2, 0.062);
  for (const [x, y, r, way] of [[-0.75, 0, 0.5, 1], [0.1, -0.35, 0.68, -1], [0.85, 0.05, 0.46, -1]] as const)
    pen.line(along(40, (t) => place({ x: x + Math.cos(way * t * 11 + 2.4) * r * (1 - 0.8 * t), y: y + Math.sin(way * t * 11 + 2.4) * r * (1 - 0.8 * t) })), 2.2, 0.85);
  for (let i = -3; i <= 3; i++) {
    const long = between(rng, 0.9, 1.7);
    pen.line(along(12, (t) => place({ x: i * (0.24 + 0.16 * t) + 0.05 * Math.sin(t * 9 + i), y: 0.62 + long * t })), 1.4, 0.6);
  }
}
function star(pen: Pen, at: Point, s: number, points: number): void {
  const p = along(points * 2, (t) => {
    const i = Math.round(t * points * 2);
    const r = s * (i % 2 ? 0.3 : 1);
    return { x: at.x + Math.cos(t * TAU) * r, y: at.y + Math.sin(t * TAU) * r };
  });
  pen.fill(p, 0.9, 0, 0);
}

/** The four routes in the piece between edge i and edge i + 1, out from the middle. */
export function routePiece(i: number, k: number): Point[] {
  const [r0, r1] = [EDGES[i], i === 3 ? 0.9 : EDGES[i + 1]];
  const [a0, a1] = [CROSS[i] + (k * Math.PI) / 2, (i === 3 ? CROSS[3] + 0.5 : CROSS[i + 1]) + ((k + (i % 2)) * Math.PI) / 2];
  // It leaves and arrives straight outwards, so that two pieces go on without a bend.
  return along(40, (t) => polar(r0 + (r1 - r0) * t, a0 + (a1 - a0) * (t * t * (3 - 2 * t))));
}

/** Draws the chart a piece at a time. */
export function* drawChart(c: Ctx): Generator<void> {
  c.fillStyle = "#000";
  c.fillRect(0, 0, SHEET, SHEET);
  const pen = new Pen(c, createRng(41));
  const { rng } = pen;
  // Lines of the compass, from the middle and from eight more roses.
  for (let i = 0; i < 32; i++) pen.line(along(10, (t) => polar(0.17 + 0.83 * t, (i / 32) * TAU)), i % 2 ? 0.9 : 1.3, i % 2 ? 0.2 : 0.32);
  yield;
  for (let i = 0; i < 8; i++) {
    const at = polar(0.69, ((i + 0.5) / 8) * TAU);
    for (let k = 0; k < 16; k++) {
      const d = polar(1, (k / 16) * TAU);
      const b = at.x * d.x + at.y * d.y;
      pen.line([at, { x: at.x + d.x * Math.min(0.62, -b + Math.sqrt(b * b + 1 - 0.476)), y: at.y + d.y * Math.min(0.62, -b + Math.sqrt(b * b + 1 - 0.476)) }], 0.9, 0.17);
    }
  }
  yield;
  const lands: readonly (readonly [number, number, number, number, number])[] = [[0.6, 0.45, 0.16, 0.1, 0.5], [0.79, 2.35, 0.2, 0.085, 0.7], [0.56, 3.75, 0.15, 0.1, 2], [0.8, 5.2, 0.17, 0.1, 0.2], [0.38, 1.5, 0.075, 0.05, 0.3], [0.84, 1.15, 0.07, 0.05, 1], [0.4, 5.9, 0.06, 0.045, 2], [0.62, 4.45, 0.05, 0.036, 1.2]];
  for (const [r, a, long, wide, t] of lands) {
    land(pen, polar(r, a), long, wide, t);
    yield;
  }
  serpent(pen, polar(0.72, 3.0), 0.2, 0.12);
  yield;
  arms(pen, polar(0.7, 1.74), 0.19, 0.05);
  yield;
  whale(pen, polar(0.68, 5.92), 0.17, -0.1);
  ship(pen, polar(0.5, 2.5), 0.1, 0.06, 1);
  yield;
  ship(pen, polar(0.68, 0.98), 0.1, -0.08, -1);
  ship(pen, polar(0.49, 4.95), 0.095, 0.05, 1);
  yield;
  for (let i = 0; i < 8; i++) wind(pen, ((i + 0.32) / 8) * TAU);
  yield;
  // The rose round the brass.
  for (let i = 0; i < 16; i++) {
    const [a, far, w] = [(i / 16) * TAU, i % 4 === 0 ? 0.36 : i % 2 ? 0.225 : 0.295, i % 4 === 0 ? 0.13 : 0.1];
    const [tip, l, r] = [polar(far, a), polar(0.17, a - w), polar(0.17, a + w)];
    pen.clear([tip, l, polar(0.17, a), r]);
    pen.fill([tip, polar(0.17, a), r], 0.78, 0, 0);
    pen.line([l, tip, r], 2.2, 0.9);
    if (i % 2) star(pen, polar(0.335, a), 0.012, 4);
  }
  // Stars that belong together, and the moon as it grows and goes.
  for (let g = 0; g < 7; g++) {
    const a = g * 0.9 + 0.3;
    const group = Array.from({ length: 5 }, (_, i) => polar(between(rng, 0.42, 0.55), a + i * 0.11 + between(rng, -0.03, 0.03)));
    pen.line(group, 1, 0.4);
    group.forEach((p, i) => star(pen, p, i % 2 ? 0.007 : 0.012, i % 2 ? 4 : 6));
  }
  yield;
  for (let i = 0; i < 24; i++) {
    const [at, r, lit] = [polar(0.835, ((i + 0.5) / 24) * TAU), 0.0125, Math.cos((i / 24) * TAU)];
    pen.line(along(16, (t) => ({ x: at.x + Math.cos(t * TAU) * r, y: at.y + Math.sin(t * TAU) * r })), 1.4, 0.7);
    pen.fill([...along(10, (t) => ({ x: at.x + Math.cos((t - 0.5) * Math.PI) * r, y: at.y + Math.sin((t - 0.5) * Math.PI) * r })), ...along(10, (t) => ({ x: at.x + Math.cos((0.5 - t) * Math.PI) * r * lit, y: at.y + Math.sin((0.5 - t) * Math.PI) * r }))], 0.7, 0, 0);
  }
  // Scales at the edges of the rings.
  EDGES.forEach((r, i) => {
    if (!i) return;
    for (const k of [0.007, 0.021]) pen.arc(r - k, 1.5, 0.75);
    if (i < 4) for (const k of [0.007, 0.018]) pen.arc(r + k, 1.4, 0.65);
    const n = [0, 72, 120, 180, 240][i];
    for (let k = 0; k < n; k++) {
      const [a, b] = [(k / n) * TAU, ((k + 1) / n) * TAU];
      if (k % 2 === 0) pen.fill([polar(r - 0.021, a), polar(r - 0.007, a), polar(r - 0.007, b), polar(r - 0.021, b)], 0.62, 0, 0);
      if (k % (n / 12) === 0) star(pen, polar(r - 0.038, a), 0.011, 4);
    }
  });
  yield;
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 4; k++) {
      const piece = routePiece(i, k);
      pen.route(piece);
      // In ink it is only a row of short strokes.
      for (let j = 1; j < 38; j += 5) pen.line(piece.slice(j, j + 3), 4, 0.85);
      if (i === 3) for (const w of [0.8, 2.36]) pen.line([-1, 0, 1].map((t) => ({ x: piece[40].x + Math.cos(w) * 0.022 * t, y: piece[40].y + Math.sin(w) * 0.022 * t })), 5.5, 0.95);
    }
  }
}
