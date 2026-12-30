/** One list of textured boards in space, filled anew each frame and sent in one go. */
import type { V3 } from "./layout";
import type { Cell } from "./sprites";

export const STRIDE = 10;
const MAX = 6000;
export type Tint = readonly [number, number, number, number];
export type Sheet = "sprites" | "logo";
export interface Run {
  sheet: Sheet;
  first: number;
  count: number;
}

export class Boards {
  readonly data = new Float32Array(MAX * 4 * STRIDE);
  count = 0;
  runs: Run[] = [];

  clear(): void {
    this.count = 0;
    this.runs = [];
  }
  /** The next boards take their picture from here. Returns the run, so that the bat can be drawn between two. */
  use(sheet: Sheet): void {
    this.runs.push({ sheet, first: this.count, count: 0 });
  }
  /** Corners: the picture's top left, top right, bottom right, bottom left; `ends` = its two shares along the top and the bottom edge (a letter broken in two). */
  quad(a: V3, b: V3, c: V3, d: V3, [u, v, w, h]: Cell, [r, g, bl, al]: Tint, far = 0, ends: readonly [number, number, number, number] = [0, 1, 1, 0]): void {
    if (this.count >= MAX || al <= 0.003) return;
    const o = this.count * 4 * STRIDE;
    const put = (k: number, p: V3, x: number, y: number) => {
      const i = o + k * STRIDE;
      const t = this.data;
      t[i] = p[0];
      t[i + 1] = p[1];
      t[i + 2] = p[2];
      t[i + 3] = x;
      t[i + 4] = y;
      t[i + 5] = r;
      t[i + 6] = g;
      t[i + 7] = bl;
      t[i + 8] = al;
      t[i + 9] = far;
    };
    put(0, a, u + w * ends[0], v);
    put(1, b, u + w * ends[1], v);
    put(2, c, u + w * ends[2], v + h);
    put(3, d, u + w * ends[3], v + h);
    this.count++;
    const run = this.runs[this.runs.length - 1];
    if (run) run.count++;
  }
  /** A flat thing: its middle and its half axes to the right and down. */
  flat(at: V3, x: V3, y: V3, cell: Cell, tint: Tint, far = 0): void {
    this.quad(
      [at[0] - x[0] - y[0], at[1] - x[1] - y[1], at[2] - x[2] - y[2]],
      [at[0] + x[0] - y[0], at[1] + x[1] - y[1], at[2] + x[2] - y[2]],
      [at[0] + x[0] + y[0], at[1] + x[1] + y[1], at[2] + x[2] + y[2]],
      [at[0] - x[0] + y[0], at[1] - x[1] + y[1], at[2] - x[2] + y[2]],
      cell,
      tint,
      far
    );
  }
}

/** Every board as two triangles. */
export function boardIndices(): Uint16Array {
  const out = new Uint16Array(MAX * 6);
  for (let i = 0; i < MAX; i++) out.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  return out;
}
