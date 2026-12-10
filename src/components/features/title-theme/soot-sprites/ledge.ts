/**
 * The title's top line as ground for the soot sprites. The logo bitmap (its
 * alpha, painted at its on-screen CSS size) is read once per layout: the first
 * line of letters is found, and its top edge (the cap line, one value per
 * column) becomes the ledge they walk on. Narrow gaps between letters are
 * bridged; places where a letter's body is wide and tall enough below its top
 * edge become hiding spots (a sprite sinks behind the letter there and peeks
 * over its top). Pure, so it is unit-tested on synthetic bitmaps.
 *
 * All values are CSS px relative to the logo's drawn rectangle.
 */

export interface Segment {
  from: number;
  to: number;
}

export interface HideSpot {
  x: number;
  /** Share of a sprite-sized box under the letter top that the letter covers. */
  cover: number;
  /** How deep a sprite may sink there before its feet show under the letter. */
  depth: number;
}

export interface Ledge {
  width: number;
  height: number;
  /** Ground y per column (the highest letter top under a sprite's feet); NaN off the ledge. */
  ground: Float32Array;
  segments: Segment[];
  hideSpots: HideSpot[];
  /** Top and bottom of the first line of letters. */
  lineTop: number;
  lineBottom: number;
}

const INK = 110;
/** Below this share of a hiding box covered by the letter, it is no place to hide. */
export const MIN_COVER = 0.34;

function inkAt(data: Uint8ClampedArray, w: number, x: number, y: number): boolean {
  return data[(y * w + x) * 4 + 3] > INK;
}

/**
 * Build the ledge from RGBA pixels (`w` x `h`, the logo at its CSS size) for
 * sprites of body size `size` (px). Null when the bitmap has no usable top line.
 */
export function buildLedge(data: Uint8ClampedArray, w: number, h: number, size: number): Ledge | null {
  if (w < 8 || h < 8 || data.length < w * h * 4) return null;
  const rows = new Int32Array(h);
  for (let y = 0; y < h; y++) {
    let n = 0;
    for (let x = 0; x < w; x++) if (inkAt(data, w, x, y)) n++;
    rows[y] = n;
  }
  const rowMin = Math.max(2, Math.round(w * 0.01));
  let lineTop = -1;
  for (let y = 0; y < h; y++) {
    if (rows[y] >= rowMin) {
      lineTop = y;
      break;
    }
  }
  if (lineTop < 0) return null;
  // The line ends at the first run of (nearly) empty rows.
  const emptyRun = Math.max(2, Math.round(h * 0.03));
  const emptyMax = Math.max(1, Math.round(w * 0.004));
  let lineBottom = h;
  let run = 0;
  for (let y = lineTop; y < h; y++) {
    if (rows[y] <= emptyMax) {
      run++;
      if (run >= emptyRun) {
        lineBottom = y - run + 1;
        break;
      }
    } else run = 0;
  }

  // The top edge, per column.
  const top = new Float32Array(w).fill(NaN);
  const tops: number[] = [];
  for (let x = 0; x < w; x++) {
    for (let y = lineTop; y < lineBottom; y++) {
      if (inkAt(data, w, x, y)) {
        top[x] = y;
        tops.push(y);
        break;
      }
    }
  }
  if (!tops.length) return null;
  tops.sort((a, b) => a - b);
  const capTop = tops[Math.floor(tops.length * 0.25)];
  const tol = Math.max(2, (lineBottom - lineTop) * 0.2);
  const base = new Float32Array(w).fill(NaN);
  for (let x = 0; x < w; x++) if (top[x] <= capTop + tol) base[x] = top[x];

  // Bridge narrow gaps (between letters, inside a letter's top) at the lower of the two rims.
  const gapMax = Math.round(size * 0.7);
  let x = 0;
  while (x < w) {
    if (!Number.isNaN(base[x])) {
      x++;
      continue;
    }
    const start = x;
    while (x < w && Number.isNaN(base[x])) x++;
    if (start > 0 && x < w && x - start <= gapMax) {
      const rim = Math.max(base[start - 1], base[x]);
      for (let k = start; k < x; k++) base[k] = rim;
    }
  }

  // Segments long enough to stand on.
  const segments: Segment[] = [];
  x = 0;
  while (x < w) {
    if (Number.isNaN(base[x])) {
      x++;
      continue;
    }
    const start = x;
    while (x < w && !Number.isNaN(base[x])) x++;
    if (x - start >= size * 1.1) segments.push({ from: start, to: x - 1 });
  }
  if (!segments.length) return null;

  // Ground under a pair of feet: the highest top within reach.
  const reach = Math.max(1, Math.round(size * 0.28));
  const ground = new Float32Array(w).fill(NaN);
  for (const seg of segments) {
    for (let c = seg.from; c <= seg.to; c++) {
      let g = Infinity;
      for (let k = Math.max(seg.from, c - reach); k <= Math.min(seg.to, c + reach); k++) g = Math.min(g, base[k]);
      ground[c] = g;
    }
  }

  return {
    width: w,
    height: h,
    ground,
    segments,
    hideSpots: findHideSpots(data, w, lineBottom, ground, segments, size),
    lineTop,
    lineBottom,
  };
}

/** Summed-area table of ink, (w+1) x (h+1). */
function integral(data: Uint8ClampedArray, w: number, h: number): Int32Array {
  const s = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += inkAt(data, w, x, y) ? 1 : 0;
      s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + row;
    }
  }
  return s;
}

function findHideSpots(
  data: Uint8ClampedArray,
  w: number,
  lineBottom: number,
  ground: Float32Array,
  segments: Segment[],
  size: number
): HideSpot[] {
  const h = lineBottom;
  const sat = integral(data, w, h);
  const sum = (x0: number, y0: number, x1: number, y1: number) =>
    sat[y1 * (w + 1) + x1] - sat[y0 * (w + 1) + x1] - sat[y1 * (w + 1) + x0] + sat[y0 * (w + 1) + x0];
  const half = Math.max(2, Math.round(size * 0.4));
  const cover = new Float32Array(w);
  for (const seg of segments) {
    for (let c = seg.from + half; c <= seg.to - half; c++) {
      const g = ground[c];
      const y0 = Math.min(h, Math.round(g + size * 0.12));
      const y1 = Math.min(h, Math.round(g + size * 0.8));
      const want = (2 * half + 1) * Math.max(1, Math.round(size * 0.68));
      if (y1 <= y0) continue;
      cover[c] = sum(c - half, y0, c + half + 1, y1) / want;
    }
  }
  const spots: HideSpot[] = [];
  const order = Array.from(cover.keys())
    .filter((c) => cover[c] >= MIN_COVER)
    .sort((a, b) => cover[b] - cover[a]);
  const gap = size * 0.8;
  for (const c of order) {
    if (spots.some((s) => Math.abs(s.x - c) < gap)) continue;
    spots.push({ x: c, cover: cover[c], depth: Math.max(0, lineBottom - ground[c] - 1) });
  }
  return spots.sort((a, b) => a.x - b.x);
}

/** A flat ledge along the top of a box (a text logo, or a bitmap we may not read). */
export function flatLedge(width: number, height: number, size: number): Ledge | null {
  const w = Math.round(width);
  if (w < size * 1.1 || height < 4) return null;
  const ground = new Float32Array(w).fill(0);
  const spots: HideSpot[] = [];
  for (let x = size; x < w - size; x += size * 1.6) spots.push({ x: Math.round(x), cover: 1, depth: height });
  return { width: w, height, ground, segments: [{ from: 0, to: w - 1 }], hideSpots: spots, lineTop: 0, lineBottom: height };
}

/** Ground at x (interpolated, clamped to the nearest segment). */
export function groundAt(ledge: Ledge, x: number): number {
  const seg = segmentOf(ledge, x);
  const c = Math.max(seg.from, Math.min(seg.to, x));
  const i = Math.floor(c);
  const a = ledge.ground[i];
  const b = ledge.ground[Math.min(seg.to, i + 1)];
  const f = c - i;
  return a + (b - a) * f;
}

/** The segment holding x, else the nearest one. */
export function segmentOf(ledge: Ledge, x: number): Segment {
  let best = ledge.segments[0];
  let bestD = Infinity;
  for (const s of ledge.segments) {
    const d = x < s.from ? s.from - x : x > s.to ? x - s.to : 0;
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

/** Where a sprite of `size` may stand on segment `seg`: [min, max] of its centre. */
export function standRange(seg: Segment, size: number): [number, number] {
  const m = size * 0.42;
  const lo = seg.from + m;
  const hi = seg.to - m;
  return lo <= hi ? [lo, hi] : [(seg.from + seg.to) / 2, (seg.from + seg.to) / 2];
}
