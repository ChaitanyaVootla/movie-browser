/** The baked folds as something to draw: any moment between figure (0) and flat sheet (1). Pure. */
import { FOLDS, type BakedFold } from "./folds.data";

export type FigureId = keyof typeof FOLDS;
/** The order a click goes through. */
export const FIGURES: readonly FigureId[] = ["crane", "boat", "pajarita"];

export interface FoldMesh {
  verts: number;
  frames: number;
  /** frames x verts x 3, then one more state: wings (sides) let down. */
  pos: Float32Array;
  uv: Float32Array;
  tris: Uint8Array;
  /** Triples: vertex a, vertex b, fold side. */
  creases: Int8Array;
  sky: Uint8Array;
}
/** Per corner: position 3, face normal 3, sheet uv 2, sky front, sky back. */
export const STRIDE = 10;

function bytes(b64: string): Uint8Array {
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function decodeFold(f: BakedFold): FoldMesh {
  const pos = new Int16Array(bytes(f.pos).buffer);
  const uv = new Uint16Array(bytes(f.uv).buffer);
  const n = f.verts * 3;
  // Slide each figure, as it opens, to the middle: then all of them end on the very same square.
  const flat = (f.frames - 1) * n;
  const off = [0, 1].map((k) => pos[flat + k] / 16000 - (uv[k] / 65535 - 0.5));
  return {
    verts: f.verts,
    frames: f.frames,
    pos: Float32Array.from(pos, (v, i) => v / 16000 - (i % 3 < 2 && i < f.frames * n ? (off[i % 3] * Math.floor(i / n)) / (f.frames - 1) : 0)),
    uv: Float32Array.from(uv, (v) => v / 65535),
    tris: bytes(f.tris),
    creases: new Int8Array(bytes(f.creases).buffer),
    sky: bytes(f.sky),
  };
}

/** Writes the state `open` (0 = figure, 1 = flat sheet) with `flutter` (0 = rest, 1 = wings down, below 0 = up) into `out`. Returns the lowest y. */
export function foldState(m: FoldMesh, open: number, flutter: number, out: Float32Array): number {
  const n = m.verts * 3;
  const at = Math.min(Math.max(open, 0), 1) * (m.frames - 1);
  const i = Math.min(Math.floor(at), m.frames - 2);
  const t = at - i;
  const f = flutter * Math.max(0, 1 - at);
  const alt = m.frames * n;
  let low = Infinity;
  for (let k = 0; k < n; k++) {
    const a = m.pos[i * n + k];
    const v = a + (m.pos[(i + 1) * n + k] - a) * t + (m.pos[alt + k] - m.pos[k]) * f;
    out[k] = v;
    if (k % 3 === 1 && v < low) low = v;
  }
  return low;
}

/** Spreads a state into flat-shaded corners (see STRIDE). The figure's own shade fades as the paper opens. */
export function spreadCorners(m: FoldMesh, state: Float32Array, open: number, out: Float32Array): void {
  const shade = Math.max(0, 1 - open * (m.frames - 1) * 0.4);
  for (let t = 0; t < m.tris.length; t += 3) {
    const [a, b, c] = [m.tris[t] * 3, m.tris[t + 1] * 3, m.tris[t + 2] * 3];
    const [ux, uy, uz] = [state[b] - state[a], state[b + 1] - state[a + 1], state[b + 2] - state[a + 2]];
    const [vx, vy, vz] = [state[c] - state[a], state[c + 1] - state[a + 1], state[c + 2] - state[a + 2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const l = Math.hypot(nx, ny, nz) || 1;
    for (let k = 0; k < 3; k++) {
      const v = m.tris[t + k];
      const o = (t + k) * STRIDE;
      out[o] = state[v * 3];
      out[o + 1] = state[v * 3 + 1];
      out[o + 2] = state[v * 3 + 2];
      out[o + 3] = nx / l;
      out[o + 4] = ny / l;
      out[o + 5] = nz / l;
      out[o + 6] = m.uv[v * 2];
      out[o + 7] = m.uv[v * 2 + 1];
      out[o + 8] = 1 - (1 - m.sky[(t + k) * 2] / 255) * shade;
      out[o + 9] = 1 - (1 - m.sky[(t + k) * 2 + 1] / 255) * shade;
    }
  }
}

export const loadFigure = (id: FigureId): FoldMesh => decodeFold(FOLDS[id]);
