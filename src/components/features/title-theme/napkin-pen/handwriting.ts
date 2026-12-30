/** A salesman's hand: a price, the last one struck out, a signature that takes up all the room. Own strokes, no font. Pure. */
export interface Ink {
  /** Napkin shares, 0..1. */
  a: number;
  b: number;
}
export type Stroke = Ink[];
type Raw = readonly (readonly [number, number])[];

/** Digits as pen strokes in a box one high (y down): [width, strokes]. */
const SIGNS: Record<string, [number, Raw[]]> = {
  $: [0.62, [[[0.56, 0.2], [0.34, 0.1], [0.1, 0.2], [0.12, 0.42], [0.34, 0.52], [0.54, 0.66], [0.5, 0.88], [0.24, 0.94], [0.02, 0.8]], [[0.36, -0.08], [0.31, 0.5], [0.26, 1.1]]]],
  "0": [0.62, [[[0.38, 0.03], [0.12, 0.2], [0.05, 0.62], [0.22, 0.98], [0.46, 0.84], [0.56, 0.44], [0.44, 0.08], [0.3, 0.06]]]],
  "1": [0.36, [[[0.04, 0.26], [0.26, 0.02], [0.24, 0.5], [0.18, 1]]]],
  "2": [0.64, [[[0.06, 0.26], [0.22, 0.03], [0.48, 0.1], [0.48, 0.36], [0.24, 0.7], [0.02, 0.97], [0.3, 0.92], [0.64, 0.98]]]],
  "3": [0.6, [[[0.08, 0.12], [0.34, 0.01], [0.5, 0.18], [0.36, 0.42], [0.18, 0.46], [0.46, 0.54], [0.52, 0.8], [0.28, 1], [0.02, 0.86]]]],
  "4": [0.64, [[[0.34, 0.0], [0.14, 0.36], [0.02, 0.64], [0.3, 0.62], [0.62, 0.58]], [[0.48, 0.3], [0.42, 0.7], [0.36, 1.06]]]],
  "5": [0.62, [[[0.16, 0.06], [0.1, 0.44], [0.36, 0.4], [0.54, 0.62], [0.42, 0.92], [0.16, 1], [0.02, 0.86]], [[0.14, 0.06], [0.38, 0.05], [0.62, 0.0]]]],
  "6": [0.58, [[[0.48, 0.0], [0.2, 0.26], [0.05, 0.66], [0.2, 0.98], [0.44, 0.88], [0.46, 0.62], [0.26, 0.54], [0.08, 0.72]]]],
  "8": [0.6, [[[0.5, 0.14], [0.28, 0.0], [0.1, 0.16], [0.26, 0.42], [0.5, 0.66], [0.42, 0.96], [0.14, 0.96], [0.08, 0.7], [0.34, 0.42], [0.52, 0.16], [0.4, 0.04]]]],
};

/** A smooth line through the points (Catmull-Rom), a dot every hundredth or so of the napkin. */
export function smooth(raw: Raw, at: (x: number, y: number) => Ink): Stroke {
  const p = raw.map(([x, y]) => at(x, y));
  const out: Stroke = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [p0, p1, p2, p3] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    const n = Math.max(2, Math.ceil(Math.hypot(p2.a - p1.a, p2.b - p1.b) / 0.012));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const f = (q: (v: Ink) => number) => 0.5 * (2 * q(p1) + (q(p2) - q(p0)) * t + (2 * q(p0) - 5 * q(p1) + 4 * q(p2) - q(p3)) * t * t + (3 * q(p1) - q(p0) - 3 * q(p2) + q(p3)) * t ** 3);
      out.push({ a: f((v) => v.a), b: f((v) => v.b) });
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

/** Two prices a napkin, the second bigger and greedier; then it is signed and used up. */
const LINES = [
  { a: 0.13, b: 0.12, size: 0.2 },
  { a: 0.1, b: 0.36, size: 0.27 },
];
/** $20, and twice that at every click; past ten the pen starts over. */
const DOUBLINGS = 10;
export const priceOf = (sale: number): number => 20 * 2 ** (sale % DOUBLINGS);
export const lineOf = (sale: number): number => sale % 2;
export function price(value: number, line: number, rng: () => number): Stroke[] {
  const l = LINES[line];
  const text = `$${value}`;
  // Long prices are written narrower, so they stay clear of the pen's side.
  const wide = [...text].reduce((w, c) => w + SIGNS[c][0] + 0.14, 0);
  const k = Math.min(l.size, 0.62 / wide);
  let x = 0;
  const strokes: Stroke[] = [];
  [...text].forEach((c, i) => {
    const [w, raws] = SIGNS[c];
    const [dx, dy, grow] = [x, (rng() - 0.5) * 0.08 - i * 0.035, 0.94 + 0.12 * rng()];
    // A forward slant, and a line that climbs.
    for (const raw of raws) strokes.push(smooth(raw, (px, py) => ({ a: l.a + (dx + px * grow - (py - 0.5) * 0.16) * k, b: l.b + (dy + py * grow) * Math.min(l.size, k * 1.35) })));
    x += w + 0.14;
  });
  return strokes;
}
export function strike(line: number, value: number): Stroke[] {
  const l = LINES[line];
  const wide = Math.min(0.62, String(value).length * 0.76 * l.size + 0.8 * l.size);
  const mid = l.b + l.size * 0.46;
  return [smooth([[0, 0.05], [0.3, 0.02], [0.7, -0.03], [1, -0.07]], (x, y) => ({ a: l.a - 0.02 + x * wide, b: mid + y * 0.5 }))];
}
/** Big loops, a run of teeth, a tail thrown back under the whole thing. */
const SIGNATURE: Raw[] = [
  [[0.1, 0.66], [0.02, 0.36], [0.16, 0.02], [0.27, 0.12], [0.2, 0.6], [0.1, 0.98], [0.04, 0.8], [0.26, 0.5], [0.34, 0.38], [0.33, 0.62], [0.4, 0.44], [0.42, 0.64], [0.5, 0.4], [0.5, 0.62], [0.58, 0.36], [0.62, 0.02], [0.67, 0.08], [0.6, 0.6], [0.7, 0.46], [0.72, 0.6], [0.82, 0.42], [1, 0.3]],
  [[1.02, 0.62], [0.6, 0.74], [0.14, 0.9], [0.3, 0.96], [0.86, 0.82]],
];
export const signature = (): Stroke[] => SIGNATURE.map((raw) => smooth(raw, (x, y) => ({ a: 0.08 + x * 0.6, b: 0.67 + y * 0.29 - x * 0.05 })));

/** The pen's whole run: where it is at a time, and whether it touches. */
export interface Track {
  strokes: Stroke[];
  /** When each stroke starts and ends, seconds. */
  spans: [number, number][];
  seconds: number;
}
/** `speed` = napkin sides a second. */
export function track(strokes: Stroke[], speed: number): Track {
  let t = 0;
  let last: Ink | null = null;
  const spans = strokes.map((s): [number, number] => {
    if (last) t += 0.05 + Math.hypot(s[0].a - last.a, s[0].b - last.b) / (speed * 1.8);
    let length = 0;
    for (let i = 1; i < s.length; i++) length += Math.hypot(s[i].a - s[i - 1].a, s[i].b - s[i - 1].b);
    const from = t;
    t += 0.03 + length / speed;
    last = s[s.length - 1];
    return [from, t];
  });
  return { strokes, spans, seconds: t };
}
/** Stroke `i` and point `j` reached at `t`; between strokes the pen is up (`lift` 0..1) on its way to the next. */
export function penAt(tr: Track, t: number): Ink & { i: number; j: number; lift: number } {
  for (let i = 0; i < tr.spans.length; i++) {
    const s = tr.strokes[i];
    const [from, to] = tr.spans[i];
    if (t < from) {
      const prev = tr.strokes[i - 1]?.at(-1) ?? s[0];
      const start = tr.spans[i - 1]?.[1] ?? 0;
      const k = from > start ? (t - start) / (from - start) : 1;
      return { a: prev.a + (s[0].a - prev.a) * k, b: prev.b + (s[0].b - prev.b) * k, i, j: 0, lift: 4 * k * (1 - k) };
    }
    if (t <= to) {
      const j = Math.min(s.length - 1, Math.floor(((t - from) / (to - from)) * s.length));
      return { ...s[j], i, j, lift: 0 };
    }
  }
  const s = tr.strokes[tr.strokes.length - 1];
  return { ...s[s.length - 1], i: tr.strokes.length - 1, j: s.length - 1, lift: 0 };
}
