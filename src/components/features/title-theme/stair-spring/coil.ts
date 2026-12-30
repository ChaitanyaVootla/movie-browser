/** The wound flat wire round a line of joints (pure): fills the corners of a mesh. */
import { CORNER, type Mesh } from "../kit/mesh/mesh";
import { JOINTS, TURNS } from "./walk";

const PIECES = 34;
const RINGS = TURNS * PIECES + 1;
/** Seen a little from above and from the side, so that one looks into the coils. */
const [TILT, ASIDE] = [0.44, -0.5];
const [CT, ST, CA, SA] = [Math.cos(TILT), Math.sin(TILT), Math.cos(ASIDE), Math.sin(ASIDE)];

/** Four sides of the wire: outside, top, inside, below; two corners each. */
export function coilMesh(): Mesh {
  const order: number[] = [];
  for (let i = 0; i < RINGS - 1; i++)
    for (let f = 0; f < 4; f++) {
      const c = i * 8 + f * 2;
      order.push(c, c + 1, c + 8, c + 1, c + 9, c + 8);
    }
  return { points: new Array<number>(RINGS * 8 * CORNER).fill(0), order };
}

export interface Wire {
  x: Float32Array;
  y: Float32Array;
  radius: number;
  thick: number;
  /** How far the wire has screwed itself along. */
  twist: number;
}

export function fillCoil(out: Float32Array<ArrayBuffer>, { x, y, radius, thick, twist }: Wire): void {
  const [half, flat] = [radius * 0.085, Math.max(0.55, thick * 0.4)];
  let o = 0;
  for (let i = 0; i < RINGS; i++) {
    const u = i / (RINGS - 1);
    const at = u * (JOINTS - 1);
    const j = Math.min(JOINTS - 2, Math.floor(at));
    const k = at - j;
    const [p, q, r, s] = [Math.max(0, j - 1), j, j + 1, Math.min(JOINTS - 1, j + 2)];
    // Smooth through the joints, and which way it goes there.
    const w = [((2 - k) * k - 1) * k, (3 * k - 5) * k * k + 2, ((4 - 3 * k) * k + 1) * k, (k - 1) * k * k];
    const d = [(4 - 3 * k) * k - 1, (9 * k - 10) * k, (8 - 9 * k) * k + 1, (3 * k - 2) * k];
    const cx = 0.5 * (w[0] * x[p] + w[1] * x[q] + w[2] * x[r] + w[3] * x[s]);
    const cy = 0.5 * (w[0] * y[p] + w[1] * y[q] + w[2] * y[r] + w[3] * y[s]);
    let tx = d[0] * x[p] + d[1] * x[q] + d[2] * x[r] + d[3] * x[s];
    let ty = d[0] * y[p] + d[1] * y[q] + d[2] * y[r] + d[3] * y[s];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const a = u * TURNS * Math.PI * 2 + twist;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    // Out from the middle, and along, both turned to how we look at it.
    const [ex, ey, ez] = [-ty * c, tx * c, n];
    const [rx, rz] = [ex * CA + ez * SA, -ex * SA + ez * CA];
    const [ax, az] = [tx * CA, -tx * SA];
    const e = [rx, ey * CT + rz * ST, -ey * ST + rz * CT];
    const t = [ax, ty * CT + az * ST, -ty * ST + az * CT];
    for (let f = 0; f < 4; f++) {
      const [side, sign] = [f % 2, f < 2 ? 1 : -1];
      for (let m = 0; m < 2; m++) {
        const over = m ? 1 : -1;
        const [ke, kt] = side ? [radius + half * over, flat * sign] : [radius + half * sign, flat * over];
        for (let g = 0; g < 3; g++) out[o + g] = (g === 0 ? cx : g === 1 ? cy : 0) + e[g] * ke + t[g] * kt;
        for (let g = 0; g < 3; g++) out[o + 3 + g] = (side ? t[g] : e[g]) * sign;
        out[o + 6] = f;
        out[o + 7] = 0;
        out[o + 8] = u;
        out[o + 9] = c;
        out[o + 10] = 0;
        o += CORNER;
      }
    }
  }
}
