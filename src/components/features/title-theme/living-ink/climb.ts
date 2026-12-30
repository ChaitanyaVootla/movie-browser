/**
 * How ink climbs the letters. For every point: how high the ink must stand (its "level") before it is
 * wet, found once by letting a front run from the letters' feet through paper that is quick in narrow
 * upright channels and slow between them. One number then moves a whole letter's ink up and down, and
 * its fingers thin out, split, meet and run back by themselves.
 */
import { FOOT, GRID, LOGO, PAD } from "./space";

export interface Letter {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export interface ClimbMap {
  /** Two numbers per cell of GRID: the level that wets it, and the distance inside (+) or outside (-) the letters. */
  field: Float32Array;
  /** Left to right. */
  letters: Letter[];
  /** Which letter a cell of the logo belongs to, -1 = none. */
  owner: Int8Array;
}

const INK = 110;
const FAR = 1e5;
/** Picked by eye: every letter gets fingers of its own. */
const SEED = 7;

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number, seed: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j];
  const [u, v] = [f * f * (3 - 2 * f), g * g * (3 - 2 * g)];
  const [a, b, c, d] = [hash(i, j, seed), hash(i + 1, j, seed), hash(i, j + 1, seed), hash(i + 1, j + 1, seed)];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const ridge = (v: number, from: number, to: number) => {
  const c = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return c * c * (3 - 2 * c);
};

/** How fast the front runs at a point of a letter: channels a few units wide that lean and wander, fine veins, and almost nothing between them. */
export function speedAt(x: number, y: number, seed = SEED): number {
  const lean = x + (noise(y * 0.04, x * 0.014, seed) - 0.5) * 13;
  const broad = noise(lean * 0.27, y * 0.018, seed + 3) * 0.78 + noise(lean * 0.62, y * 0.04, seed + 5) * 0.22;
  const vein = noise((x + (noise(y * 0.07, x * 0.03, seed + 9) - 0.5) * 9) * 0.62, y * 0.02, seed + 11);
  // The feet stand in it.
  const pool = Math.max(0, Math.min(1, (y - FOOT + 8) / 8));
  return 0.05 + 0.3 * pool + 1.75 * ridge(broad, 0.52, 0.78) + 1.05 * ridge(vein, 0.66, 0.92);
}

/** Letters of the logo: connected shapes over a few cells, left to right. */
export function findLetters(alpha: ArrayLike<number>, w: number = LOGO.w, h: number = LOGO.h): { letters: Letter[]; owner: Int8Array } {
  const owner = new Int8Array(w * h).fill(-1);
  const seen = new Uint8Array(w * h);
  const found: { box: Letter; cells: number[] }[] = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || alpha[start] <= INK) continue;
    const cells = [start];
    seen[start] = 1;
    const box: Letter = { x0: w, x1: 0, y0: h, y1: 0 };
    for (let n = 0; n < cells.length; n++) {
      const i = cells[n];
      const x = i % w;
      const y = (i - x) / w;
      box.x0 = Math.min(box.x0, x);
      box.x1 = Math.max(box.x1, x);
      box.y0 = Math.min(box.y0, y);
      box.y1 = Math.max(box.y1, y);
      for (const [j, ok] of [[i - 1, x > 0], [i + 1, x < w - 1], [i - w, y > 0], [i + w, y < h - 1]] as const) {
        if (!ok || seen[j] || alpha[j] <= INK) continue;
        seen[j] = 1;
        cells.push(j);
      }
    }
    if (cells.length > 60) found.push({ box, cells });
  }
  found.sort((a, b) => a.box.x0 + a.box.x1 - b.box.x0 - b.box.x1);
  found.slice(0, 127).forEach((f, k) => f.cells.forEach((i) => (owner[i] = k)));
  return { letters: found.slice(0, 127).map((f) => f.box), owner };
}

/** Arrival times of a front that costs `cost` per unit, starting where `time` is 0 (fast sweeping; `time` is filled in place). */
export function* sweep(time: Float32Array, cost: Float32Array, w: number, h: number, rounds: number): Generator<void, void, void> {
  for (let n = 0; n < rounds * 4; n++) {
    const right = n % 2 === 0;
    const down = n % 4 < 2;
    let moved = 0;
    for (let r = 0; r < h; r++) {
      const y = down ? r : h - 1 - r;
      for (let c = 0; c < w; c++) {
        const x = right ? c : w - 1 - c;
        const i = y * w + x;
        const a = Math.min(x > 0 ? time[i - 1] : FAR, x < w - 1 ? time[i + 1] : FAR);
        const b = Math.min(y > 0 ? time[i - w] : FAR, y < h - 1 ? time[i + w] : FAR);
        const f = cost[i];
        const gap = Math.abs(a - b);
        const t = gap >= f ? Math.min(a, b) + f : (a + b + Math.sqrt(2 * f * f - gap * gap)) / 2;
        if (t < time[i] - 1e-3) {
          time[i] = t;
          moved++;
        }
      }
      if (r % 40 === 39) yield;
    }
    if (n % 4 === 3 && !moved) return;
  }
}

function* soften(a: Float32Array, w: number, h: number): Generator<void, void, void> {
  const t = new Float32Array(a.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[y * w + x] = (a[y * w + Math.max(0, x - 1)] + 2 * a[y * w + x] + a[y * w + Math.min(w - 1, x + 1)]) / 4;
    yield;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = (t[Math.max(0, y - 1) * w + x] + 2 * t[y * w + x] + t[Math.min(h - 1, y + 1) * w + x]) / 4;
    yield;
  }
}

/** The whole map from the logo's alpha at LOGO size. A generator: run it in slices (`piecemeal`). */
export function* climbMap(alpha: ArrayLike<number>, seed = SEED): Generator<void, ClimbMap, void> {
  const { w, h } = GRID;
  const { letters, owner } = findLetters(alpha);
  yield;
  const inside = new Uint8Array(w * h);
  for (let y = 0; y < LOGO.h; y++) for (let x = 0; x < LOGO.w; x++) if (alpha[y * LOGO.w + x] > INK) inside[(y + PAD) * w + x + PAD] = 1;
  const time = new Float32Array(w * h).fill(FAR);
  const cost = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) cost[y * w + x] = inside[y * w + x] ? 1 / speedAt(x - PAD, y - PAD, seed) : 9;
    if (y % 24 === 23) yield;
  }
  // The feet: the underside of whatever comes down to the baseline.
  for (let x = 0; x < w; x++) {
    let y = h - 1;
    while (y > FOOT - 6 + PAD && !inside[y * w + x]) y--;
    if (y <= FOOT - 6 + PAD) continue;
    for (let k = 0; k < 3; k++) if (inside[(y - k) * w + x]) time[(y - k) * w + x] = 0;
  }
  yield* sweep(time, cost, w, h, 7);
  yield* soften(time, w, h);

  const out = new Float32Array(w * h);
  const within = new Float32Array(w * h);
  const one = new Float32Array(w * h).fill(1);
  for (let i = 0; i < w * h; i++) {
    out[i] = inside[i] ? 0 : FAR;
    within[i] = inside[i] ? FAR : 0;
  }
  yield* sweep(out, one, w, h, 1);
  yield* sweep(within, one, w, h, 1);
  yield* soften(out, w, h);
  yield* soften(within, w, h);
  const field = new Float32Array(w * h * 2);
  for (let i = 0; i < w * h; i++) {
    field[i * 2] = Math.min(600, time[i]);
    field[i * 2 + 1] = within[i] - out[i];
  }
  return { field, letters, owner };
}

/** The level that wets a point, or a very high one outside the map. */
export function wetsAt(map: ClimbMap, x: number, y: number): number {
  const [i, j] = [Math.round(x) + PAD, Math.round(y) + PAD];
  return i < 0 || j < 0 || i >= GRID.w || j >= GRID.h ? 600 : map.field[(j * GRID.w + i) * 2];
}

/** Per letter: points that are wet at `level(k)`, from the feet up (every third cell). */
export function wetSpots(map: ClimbMap, level: (letter: number) => number): { x: number; y: number }[][] {
  const spots: { x: number; y: number }[][] = map.letters.map(() => []);
  for (let y = LOGO.h - 1; y >= 0; y -= 3) {
    for (let x = 1; x < LOGO.w; x += 3) {
      const k = map.owner[y * LOGO.w + x];
      if (k >= 0 && wetsAt(map, x, y) < level(k)) spots[k].push({ x, y });
    }
  }
  return spots;
}

/** The tips of the fingers: the highest wet points of a letter, at least `apart` units from each other. */
export function fingerTips(spots: readonly { x: number; y: number }[], most = 3, apart = 13): { x: number; y: number }[] {
  const tips: { x: number; y: number }[] = [];
  for (const s of [...spots].sort((a, b) => a.y - b.y)) {
    if (tips.length >= most) break;
    if (tips.every((t) => Math.abs(t.x - s.x) >= apart)) tips.push(s);
  }
  return tips;
}
