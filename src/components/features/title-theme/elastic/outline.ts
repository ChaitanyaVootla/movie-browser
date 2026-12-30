/**
 * Pure: the logo's alpha to clean outlines, one shape per letter, and each letter's distance field.
 * All lengths are UNITS: a pixel of the logo at 500 px wide.
 */

export type Loop = Float64Array;
export interface Shape {
  /** left, top, right, bottom. */
  box: [number, number, number, number];
  /** Closed lines, x and y in turn: the outline first, then its holes. */
  loops: Loop[];
}

/** Marching squares at half ink. The ink lies on the same side of every line. */
export function traceLoops(alpha: ArrayLike<number>, w: number, h: number, level = 127.5): Loop[] {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : alpha[y * w + x]);
  const W = w + 2;
  const next = new Map<number, number>();
  const spot = new Map<number, [number, number]>();
  const edge = (x: number, y: number, down: boolean): number => {
    const key = ((y + 1) * W + x + 1) * 2 + (down ? 1 : 0);
    if (!spot.has(key)) {
      const a = at(x, y);
      const b = down ? at(x, y + 1) : at(x + 1, y);
      const t = (level - a) / (b - a);
      spot.set(key, down ? [x + 0.5, y + 0.5 + t] : [x + 0.5 + t, y + 0.5]);
    }
    return key;
  };
  for (let y = -1; y < h; y++) {
    for (let x = -1; x < w; x++) {
      const [a, b, c, d] = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)];
      const kind = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
      if (kind === 0 || kind === 15) continue;
      const top = () => edge(x, y, false);
      const right = () => edge(x + 1, y, true);
      const bottom = () => edge(x, y + 1, false);
      const left = () => edge(x, y, true);
      const go = (from: number, to: number) => next.set(from, to);
      const full = a + b + c + d > level * 4;
      switch (kind) {
        case 1: go(top(), left()); break;
        case 2: go(right(), top()); break;
        case 3: go(right(), left()); break;
        case 4: go(bottom(), right()); break;
        case 5:
          if (full) { go(top(), right()); go(bottom(), left()); }
          else { go(top(), left()); go(bottom(), right()); }
          break;
        case 6: go(bottom(), top()); break;
        case 7: go(bottom(), left()); break;
        case 8: go(left(), bottom()); break;
        case 9: go(top(), bottom()); break;
        case 10:
          if (full) { go(left(), top()); go(right(), bottom()); }
          else { go(left(), bottom()); go(right(), top()); }
          break;
        case 11: go(right(), bottom()); break;
        case 12: go(left(), right()); break;
        case 13: go(top(), right()); break;
        default: go(left(), top());
      }
    }
  }
  const loops: Loop[] = [];
  while (next.size) {
    const first = next.keys().next().value as number;
    const line: number[] = [];
    for (let k: number | undefined = first; k !== undefined && next.has(k); ) {
      const p = spot.get(k);
      if (p) line.push(p[0], p[1]);
      const to: number | undefined = next.get(k);
      next.delete(k);
      k = to;
    }
    if (line.length >= 16) loops.push(Float64Array.from(line));
  }
  return loops;
}

export function areaOf(l: Loop): number {
  let sum = 0;
  for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2) sum += l[j] * l[i + 1] - l[i] * l[j + 1];
  return sum / 2;
}

/** Drops the points that say nothing: what is left lies within `slack` of the line. Straight strokes become two points. */
export function simplify(l: Loop, slack: number): Loop {
  const n = l.length / 2;
  // Two points that surely are corners: the ones farthest apart.
  let [a, b, far] = [0, 0, -1];
  for (let i = 0; i < n; i++) if (Math.hypot(l[i * 2] - l[0], l[i * 2 + 1] - l[1]) > far) [a, far] = [i, Math.hypot(l[i * 2] - l[0], l[i * 2 + 1] - l[1])];
  far = -1;
  for (let i = 0; i < n; i++) if (Math.hypot(l[i * 2] - l[a * 2], l[i * 2 + 1] - l[a * 2 + 1]) > far) [b, far] = [i, Math.hypot(l[i * 2] - l[a * 2], l[i * 2 + 1] - l[a * 2 + 1])];
  const keep = new Uint8Array(n);
  keep[a] = keep[b] = 1;
  const spans: [number, number][] = [[a, b], [b, a]];
  while (spans.length) {
    const [from, to] = spans.pop() as [number, number];
    const steps = (to - from + n) % n;
    if (steps < 2) continue;
    const [x0, y0] = [l[from * 2], l[from * 2 + 1]];
    const [dx, dy] = [l[to * 2] - x0, l[to * 2 + 1] - y0];
    const len = Math.hypot(dx, dy) || 1;
    let [worst, off] = [-1, slack];
    for (let s = 1; s < steps; s++) {
      const i = (from + s) % n;
      const d = Math.abs((l[i * 2] - x0) * dy - (l[i * 2 + 1] - y0) * dx) / len;
      if (d > off) [worst, off] = [i, d];
    }
    if (worst < 0) continue;
    keep[worst] = 1;
    spans.push([from, worst], [worst, to]);
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(l[i * 2], l[i * 2 + 1]);
  return Float64Array.from(out);
}

/** Rounds the gentle bends that came out as corners; true corners stay. */
export function smooth(l: Loop): Loop {
  const n = l.length / 2;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const [p, q] = [(i + n - 1) % n, (i + 1) % n];
    const [x, y] = [l[i * 2], l[i * 2 + 1]];
    const [ax, ay] = [x - l[p * 2], y - l[p * 2 + 1]];
    const [bx, by] = [l[q * 2] - x, l[q * 2 + 1] - y];
    const turn = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
    if (turn > 0.62 || turn < 0.02) {
      out.push(x, y);
      continue;
    }
    const [r, s] = [Math.min(0.25, 5 / Math.hypot(ax, ay)), Math.min(0.25, 5 / Math.hypot(bx, by))];
    out.push(x - ax * r, y - ay * r, x + bx * s, y + by * s);
  }
  return Float64Array.from(out);
}

export function insideLoops(loops: readonly Loop[], x: number, y: number): boolean {
  let hit = false;
  for (const l of loops) {
    for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2) {
      if (l[i + 1] > y !== l[j + 1] > y && x < ((l[j] - l[i]) * (y - l[i + 1])) / (l[j + 1] - l[i + 1]) + l[i]) hit = !hit;
    }
  }
  return hit;
}

/** The letters from left to right. */
export function traceLetters(alpha: ArrayLike<number>, w: number, h: number): Shape[] {
  const loops = traceLoops(alpha, w, h).filter((l) => Math.abs(areaOf(l)) > w * h * 0.0002);
  const sign = Math.sign(areaOf(loops.reduce((a, b) => (Math.abs(areaOf(b)) > Math.abs(areaOf(a)) ? b : a), loops[0] ?? new Float64Array(6))));
  const clean = (l: Loop) => smooth(smooth(simplify(l, 0.16)));
  const shapes = loops
    .filter((l) => Math.sign(areaOf(l)) === sign)
    .map((l): Shape => {
      const box: Shape["box"] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < l.length; i += 2) {
        box[0] = Math.min(box[0], l[i]);
        box[1] = Math.min(box[1], l[i + 1]);
        box[2] = Math.max(box[2], l[i]);
        box[3] = Math.max(box[3], l[i + 1]);
      }
      return { box, loops: [l] };
    });
  for (const hole of loops) if (Math.sign(areaOf(hole)) !== sign) shapes.find((s) => insideLoops([s.loops[0]], hole[0], hole[1]))?.loops.push(hole);
  for (const s of shapes) s.loops = s.loops.map(clean);
  return shapes.sort((a, b) => a.box[0] + a.box[2] - b.box[0] - b.box[2]);
}

export interface Field {
  /** Texels, and the unit position of the first one's corner. */
  w: number;
  h: number;
  left: number;
  top: number;
  /** Texels per unit. */
  scale: number;
  /** Distance to the outline in units, more than 0 inside, at most `REACH` either way. */
  d: Float32Array;
  /** The same without creases, for the shape of the skin. */
  soft: Float32Array;
}
export const REACH = 8;
/** How far in from its edge a letter is round. */
export const SHOULDER = 6.5;

/** How far every spot in and round a letter is from its outline. */
export function fieldOf(shape: Shape, scale: number, pad: number): Field {
  const [left, top] = [Math.floor(shape.box[0] - pad), Math.floor(shape.box[1] - pad)];
  const w = Math.ceil((shape.box[2] + pad - left) * scale);
  const h = Math.ceil((shape.box[3] + pad - top) * scale);
  const d = new Float32Array(w * h).fill(REACH * REACH);
  const cross: number[][] = Array.from({ length: h }, () => []);
  for (const l of shape.loops) {
    for (let i = 0, j = l.length - 2; i < l.length; j = i, i += 2) {
      const [x0, y0, x1, y1] = [(l[j] - left) * scale, (l[j + 1] - top) * scale, (l[i] - left) * scale, (l[i + 1] - top) * scale];
      const [dx, dy] = [x1 - x0, y1 - y0];
      const len = dx * dx + dy * dy || 1;
      const r = REACH * scale;
      const [xa, xb] = [Math.max(0, Math.floor(Math.min(x0, x1) - r)), Math.min(w - 1, Math.ceil(Math.max(x0, x1) + r))];
      const [ya, yb] = [Math.max(0, Math.floor(Math.min(y0, y1) - r)), Math.min(h - 1, Math.ceil(Math.max(y0, y1) + r))];
      for (let y = ya; y <= yb; y++) {
        const cy = y + 0.5 - y0;
        for (let x = xa; x <= xb; x++) {
          const cx = x + 0.5 - x0;
          const t = Math.max(0, Math.min(1, (cx * dx + cy * dy) / len));
          const [ex, ey] = [cx - dx * t, cy - dy * t];
          const q = (ex * ex + ey * ey) / (scale * scale);
          if (q < d[y * w + x]) d[y * w + x] = q;
        }
      }
      for (let y = Math.max(0, Math.ceil(Math.min(y0, y1) - 0.5)); y < h && y + 0.5 < Math.max(y0, y1); y++) if (y + 0.5 >= Math.min(y0, y1)) cross[y].push(x0 + (dx * (y + 0.5 - y0)) / dy);
    }
  }
  for (let y = 0; y < h; y++) {
    const c = cross[y].sort((a, b) => a - b);
    let k = 0;
    for (let x = 0; x < w; x++) {
      while (k < c.length && c[k] <= x + 0.5) k++;
      const i = y * w + x;
      d[i] = k % 2 ? Math.sqrt(d[i]) : -Math.sqrt(d[i]);
    }
  }
  return { w, h, left, top, scale, d, soft: soften(d, w, h, Math.round(1.1 * scale)) };
}

/** The distance blurred (three box passes), from a little outside to the depth of a shoulder: its slope has no creases. */
function soften(d: Float32Array, w: number, h: number, r: number): Float32Array {
  let [a, b] = [d.map((v) => Math.max(-2.5, Math.min(SHOULDER, v))), new Float32Array(d.length)];
  const pass = (count: number, length: number, step: number, next: number) => {
    for (let k = 0; k < count; k++) {
      const from = k * next;
      const at = (i: number) => a[from + Math.max(0, Math.min(length - 1, i)) * step];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < length; i++) {
        b[from + i * step] = sum / (2 * r + 1);
        sum += at(i + r + 1) - at(i - r);
      }
    }
    [a, b] = [b, a];
  };
  for (let i = 0; i < 3; i++) {
    pass(h, w, 1, w);
    pass(w, h, w, 1);
  }
  return a;
}

/** The field at a unit position (nearest texel). */
export function fieldAt(f: Field, x: number, y: number): number {
  const [i, j] = [Math.floor((x - f.left) * f.scale), Math.floor((y - f.top) * f.scale)];
  return i < 0 || j < 0 || i >= f.w || j >= f.h ? -REACH : f.d[j * f.w + i];
}
