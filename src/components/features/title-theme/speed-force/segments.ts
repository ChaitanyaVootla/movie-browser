/** The line pieces a frame is made of, packed for one instanced draw. */

/** ax ay bx by | sigmaA sigmaB gainA gainB | hue depth s */
export const SEG_FLOATS = 11;
/** `hue`: 0 = gold lightning, 1 = red light, LIGHT = not seen itself, only the light it throws. */
export const LIGHT = 2;

export interface Segments {
  data: Float32Array;
  /** Pieces in use. */
  n: number;
  cap: number;
}

export const createSegments = (cap: number): Segments => ({ data: new Float32Array(cap * SEG_FLOATS), n: 0, cap });

/** The pieces from `from` on, to be shown again. */
export const cutSegments = (o: Segments, from: number): Float32Array => o.data.slice(from * SEG_FLOATS, o.n * SEG_FLOATS);
/** Shows kept pieces again, `gain` times as bright, moved by (dx, dy). */
export function pasteSegments(o: Segments, kept: Float32Array, gain: number, hue: number, dx = 0, dy = 0): void {
  const n = Math.min(o.cap - o.n, kept.length / SEG_FLOATS);
  if (n <= 0) return;
  const start = o.n * SEG_FLOATS;
  o.data.set(n * SEG_FLOATS === kept.length ? kept : kept.subarray(0, n * SEG_FLOATS), start);
  for (let i = start; i < start + n * SEG_FLOATS; i += SEG_FLOATS) {
    o.data[i] += dx;
    o.data[i + 1] += dy;
    o.data[i + 2] += dx;
    o.data[i + 3] += dy;
    o.data[i + 6] *= gain;
    o.data[i + 7] *= gain;
    o.data[i + 8] = hue;
  }
  o.n += n;
}

/** Adds one piece; silently full at `cap` (a flash with fewer twigs is still a flash). */
export function addSegment(
  o: Segments,
  ax: number, ay: number, bx: number, by: number,
  wa: number, wb: number, ga: number, gb: number,
  hue: number, depth: number, s = 0
): void {
  if (o.n >= o.cap) return;
  const d = o.data;
  let i = o.n++ * SEG_FLOATS;
  d[i++] = ax;
  d[i++] = ay;
  d[i++] = bx;
  d[i++] = by;
  d[i++] = wa;
  d[i++] = wb;
  d[i++] = ga;
  d[i++] = gb;
  d[i++] = hue;
  d[i++] = depth;
  d[i] = s;
}
